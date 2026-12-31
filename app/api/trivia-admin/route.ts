import { contestEntryEnabled, validRoundId } from "@/lib/trivia/mode";
import { readBoundedJson } from "@/lib/trivia/request";
import { randomUUID } from "node:crypto";
import { getAdmin } from "@/lib/trivia/admin-server";
import { getPrizeByHandle } from "@/lib/catalog";
import { centralToISO, type Question } from "@/lib/trivia/admin-types";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
function parseQuestions(value:unknown): Question[]|null {
  if(!Array.isArray(value)||value.length>30)return null;
  const result:Question[]=[];
  for(const q of value){
    if(!q||typeof q.prompt!=="string"||q.prompt.length>250||!Array.isArray(q.options)||q.options.length!==4||
      q.options.some((s:unknown)=>typeof s!=="string"||s.length>140)||
      !(q.correct===null||(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4))) return null;
    result.push({prompt:q.prompt.trim(),options:q.options.map((s:string)=>s.trim()) as Question["options"],correct:q.correct});
  }
  return result;
}

export async function POST(req:Request){
  if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Invalid request."},403);
  try {
    const admin=await getAdmin();
    if(!admin)return reply({error:"Owner access required."},403);
    const {sql,schema,mode}=admin;
    const roundId=(v:unknown):v is string=>validRoundId(v,mode);
    let p; try{p=await readBoundedJson(req,45000) as Record<string,any>;}catch{return reply({error:"Invalid or oversized request."},400);}
    if(!p||typeof p!=="object")return reply({error:"Invalid request."},400);
    if(p.action==="list"){
      const rows=await sql`SELECT r.id,r.title,r.prize_handle AS prize,r.opens_at AS opens,r.closes_at AS closes,r.scheduled,
        CASE WHEN NOT r.scheduled THEN 'draft' WHEN r.opens_at>clock_timestamp() THEN 'scheduled' WHEN r.closes_at<=clock_timestamp() THEN 'closed' ELSE 'open' END AS status,
        CASE WHEN r.id='private-preview-001' THEN (SELECT count(*)::int FROM ${schema}.questions q WHERE q.round_id=r.id) ELSE jsonb_array_length(r.draft_questions) END AS "questionCount",
        (SELECT count(*)::int FROM ${schema}.attempts a WHERE a.round_id=r.id) AS attempts
        FROM ${schema}.rounds r ORDER BY r.opens_at DESC LIMIT 100`;
      return reply({rounds:rows});
    }
    if(p.action==="load"&&roundId(p.id)){
      const rows=await sql`SELECT id,title,prize_handle AS prize,opens_at AS opens,closes_at AS closes,draft_questions AS questions FROM ${schema}.rounds WHERE id=${p.id} AND NOT scheduled`;
      return rows.length?reply({draft:rows[0]}):reply({error:"This round is not an editable draft."},409);
    }
    if(p.action==="save"){
      const d=p.draft;
      const questions=parseQuestions(d?.questions);
      if(!d||typeof d.title!=="string"||d.title.trim().length>160||typeof d.prize!=="string"||d.prize.length>160||(d.prize&&!getPrizeByHandle(d.prize))||typeof d.opens!=="string"||typeof d.closes!=="string"||!questions)return reply({error:"Check the draft fields."},400);
      const opens=centralToISO(d.opens); const closes=centralToISO(d.closes);
      if(!opens||!closes||Date.parse(closes)<=Date.parse(opens))return reply({error:"Enter valid Central opening and closing times (close must follow open)."},400);
      if(d.id!==""&&(!roundId(d.id)||d.id==="private-preview-001"))return reply({error:"Invalid draft."},400);
      const id=d.id||(mode==="production"?"contest-":"preview-")+randomUUID();
      const rows=await sql`SELECT ${schema}.save_draft(${id},${d.title.trim()},${d.prize},${opens}::timestamptz,${closes}::timestamptz,${JSON.stringify(questions)}::jsonb) AS ok`;
      return rows[0].ok?reply({id}):reply({error:"The round is locked or invalid."},409);
    }
    if(p.action==="schedule"&&roundId(p.id)){
      if(!contestEntryEnabled()) return reply({error:"Official contest launch is locked. Save a draft instead."},409);
      if(p.reviewed!==true)return reply({error:"Review each correct answer before scheduling."},400);
      if(mode==="production") {
        const current=await sql`SELECT prize_handle FROM ${schema}.rounds WHERE id=${p.id}`;
        const approved=(process.env.SNXL_TRIVIA_APPROVED_PRIZES||"").split(',').map(v=>v.trim()).filter(Boolean);
        if(!current.length||!approved.includes(current[0].prize_handle))return reply({error:"Verify prize print availability, rights and cost before scheduling this shirt."},409);
      }
      const r=mode==="production"?await sql`SELECT ${schema}.schedule_official_round(${p.id}) AS result`:await sql`SELECT ${schema}.schedule_round(${p.id}) AS result`;
      const errors:Record<string,string>={locked:"The round is locked.",dates:"Set future opening and closing times at least a minute apart and no more than seven days apart.",incomplete:"Add a title, prize and at least five complete questions with four distinct choices and a selected correct answer.",overlap:"Another scheduled round overlaps these dates.",duplicate:"Question prompts must be unique.",five_required:"An official round must have exactly five complete questions for equal difficulty.",weekly_dates:"The pilot runs Monday 9 AM through Sunday 6 PM Central."};
      return r[0].result==="scheduled"?reply({ok:true}):reply({error:errors[r[0].result]||"Could not schedule this round."},409);
    }
    if(p.action==="unschedule"&&roundId(p.id)){
      const rows=await sql`SELECT ${schema}.unschedule_round(${p.id}) AS ok`;
      return rows[0].ok?reply({ok:true}):reply({error:"Only unopened rounds with no entries can return to draft."},409);
    }
    if(p.action==="results"&&roundId(p.id)){
      const r=await sql`SELECT id,title,closes_at AS closes,scheduled,closes_at<=clock_timestamp() AS closed FROM ${schema}.rounds WHERE id=${p.id}`;
      if(!r.length||!r[0].scheduled)return reply({error:"Schedule the round before viewing results."},404);
      await sql`SELECT ${schema}.settle(${p.id})`;
      const page=Number.isInteger(p.page)?Math.max(0,Math.min(1000,p.page)):0;
      const rowsQuery = mode==="production" ? sql`WITH candidates AS (
          SELECT a.*, u.email, (SELECT count(*)::int FROM jsonb_array_elements(a.responses) v WHERE v->>'kind'='answer') AS answered,
          a.rules_version IS NOT NULL AND a.rules_accepted_at IS NOT NULL AND EXISTS (SELECT 1 FROM jsonb_array_elements(a.responses) v WHERE v->>'kind'='answer') AS eligible
          FROM ${schema}.attempts a LEFT JOIN neon_auth."user" u ON u.id::text=a.user_id WHERE a.round_id=${p.id} AND a.finished_at IS NOT NULL)
          SELECT CASE WHEN eligible THEN rank() OVER(ORDER BY eligible DESC,score DESC,finished_at ASC)::int ELSE 0 END AS rank,email,score,finished_at AS finished,elapsed_ms AS "elapsedMs",answered
          FROM candidates ORDER BY eligible DESC,score DESC,finished_at ASC,user_id ASC LIMIT 25 OFFSET ${page*25}` : sql`SELECT rank() OVER(ORDER BY a.score DESC,a.finished_at ASC)::int AS rank,u.email,a.score,a.finished_at AS finished,a.elapsed_ms AS "elapsedMs",
          (SELECT count(*)::int FROM jsonb_array_elements(a.responses) v WHERE v->>'kind'='answer') AS answered
          FROM ${schema}.attempts a LEFT JOIN neon_auth."user" u ON u.id::text=a.user_id
          WHERE a.round_id=${p.id} AND a.finished_at IS NOT NULL ORDER BY a.score DESC,a.finished_at ASC,a.user_id ASC LIMIT 25 OFFSET ${page*25}`;
      const [rows,counts]=await Promise.all([rowsQuery,
        sql`SELECT count(*)::int AS started,count(*) FILTER(WHERE finished_at IS NOT NULL)::int AS finished FROM ${schema}.attempts WHERE round_id=${p.id}`
      ]);
      return reply({round:r[0],rows,counts:counts[0],page});
    }
    if(p.action==="generate"){
      const themes:Record<string,string>={trek:"Star Trek (TV and feature films)",wars:"Star Wars (canon TV and films)",mixed:"a balanced mix of Star Trek and Star Wars"};
      const difficulties:Record<string,string>={easy:"accessible fan knowledge",medium:"moderate fan knowledge",hard:"challenging but unambiguous fan knowledge"};
      if(!Object.hasOwn(themes,p.theme)||!Object.hasOwn(difficulties,p.difficulty)||![5,10,15].includes(p.count))return reply({error:"Choose a theme, difficulty and question count."},400);
      const token=req.headers.get("x-vercel-oidc-token")||process.env.VERCEL_OIDC_TOKEN;
      if(!token)return reply({error:"AI Gateway credentials are unavailable. Manual editing still works."},503);
      const quota=await sql`INSERT INTO ${schema}.generation_quota(day,calls) VALUES (CURRENT_DATE,1)
        ON CONFLICT(day) DO UPDATE SET calls=${schema}.generation_quota.calls+1 WHERE ${schema}.generation_quota.calls<5 RETURNING calls`;
      if(!quota.length)return reply({error:"Daily AI limit reached (five calls). You can still edit questions manually."},429);
      // The provider receives theme/difficulty/count only; never account or contestant data.
      const outputSchema={type:"object",additionalProperties:false,properties:{questions:{type:"array",items:{type:"object",additionalProperties:false,properties:{prompt:{type:"string"},options:{type:"array",items:{type:"string"}},correct:{type:"integer"}},required:["prompt","options","correct"]}}},required:["questions"]};
      const response=await fetch("https://ai-gateway.vercel.sh/v1/chat/completions",{
        method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
        signal:AbortSignal.timeout(24000),
        body:JSON.stringify({model:"google/gemini-2.5-flash-lite",max_tokens:3000,
          messages:[{role:"system",content:"You draft multiple-choice trivia questions for a timed quiz. Return factual, concise, uniquely answerable questions, four distinct choices each. No trick wording, obscure edition-specific claims, copyrighted quotes, or all-of-the-above. Correct is a zero-based choice index (0–3). Never invent facts. Output a JSON object matching the schema."},{role:"user",content:`Create exactly ${p.count} draft questions about ${themes[p.theme]}, difficulty: ${difficulties[p.difficulty]}. Questions must be quick to read and have one correct answer.`}],
          response_format:{type:"json_schema",json_schema:{name:"quiz_questions",strict:true,schema:outputSchema}},
          providerOptions:{gateway:{zeroDataRetention:true,disallowPromptTraining:true}}})
      });
      if(!response.ok)return reply({error:"AI Gateway could not generate questions. No automatic retry; manual editing still works."},503);
      const value=await response.json(); const content=value.choices?.[0]?.message?.content;
      let generated;try{generated=JSON.parse(content);}catch{return reply({error:"AI returned an invalid draft. Try again later or edit manually."},502);}
      const questions=parseQuestions(generated?.questions);
      if(!questions||questions.length!==p.count||questions.some(q=>!q.prompt||q.correct===null||q.options.some(s=>!s)||new Set(q.options.map(s=>s.toLowerCase())).size!==4)||new Set(questions.map(q=>q.prompt.toLowerCase())).size!==questions.length)return reply({error:"AI returned incomplete or duplicate questions. Try again later."},502);
      return reply({questions,remaining:5-quota[0].calls});
    }
    return reply({error:"Invalid request."},400);
  }catch{return reply({error:"The admin service is temporarily unavailable."},503);}
}
