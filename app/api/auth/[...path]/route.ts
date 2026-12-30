import { authIsConfigured, getAuth } from "@/lib/auth/server";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

async function handle(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", req: NextRequest, context: Context) {
  if (!authIsConfigured()) {
    return Response.json({ error: "Preview authentication disabled." }, { status: 404 });
  }
  return getAuth().handler()[method](req, context);
}

export const GET = (req: NextRequest, context: Context) => handle("GET", req, context);
export const POST = (req: NextRequest, context: Context) => handle("POST", req, context);
export const PUT = (req: NextRequest, context: Context) => handle("PUT", req, context);
export const PATCH = (req: NextRequest, context: Context) => handle("PATCH", req, context);
export const DELETE = (req: NextRequest, context: Context) => handle("DELETE", req, context);
