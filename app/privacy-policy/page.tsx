import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import SectionTitle from "@/components/ui/SectionTitle";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How ShirtNerdXL handles shirt requests, Google trivia sign-in, and optional analytics.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <Container className="max-w-3xl py-14 md:py-20">
      <SectionTitle>Privacy policy</SectionTitle>
      <div className="mt-6 space-y-4 text-sm leading-7 text-ink/80">
        <p>
          This website is a catalog with request forms and a planned weekly trivia service.
          There is no account system for shopping or online checkout. Optional website
          analytics help us understand how visitors use the site.
        </p>
        <p>
          <strong>What we collect.</strong> When you send a request or contact
          form we receive the information you type: your name, email address,
          the shirt size/color you selected, the product reference, and any
          notes you add. Shirt requests also include the shipping address you
          provide so we can quote shipping.
        </p>
        <p>
          <strong>How it is handled.</strong> Forms are delivered by Formspree,
          our form processor. Submissions are emailed to us so we can answer
          your request. We do not sell your information or use it for automated marketing.
        </p>
        <p>
          <strong>Google sign-in and trivia.</strong> If you choose to sign in with
          Google for trivia, Google and our authentication provider Neon process your
          account identifier, name and email address to authenticate you and create a
          session. When official rounds open, we use your account identifier, selected
          answers, score, timestamps, elapsed time and contest-rules acceptance to
          administer the game, enforce entry limits and calculate rankings. We use your
          name and email to manage your account and contact eligible winners. Sign-in
          alone does not enter a contest. Practice activities do not award prizes.
          We do not ask for access to your Gmail, Drive or other Google account contents,
          sell your Google account data, or use sign-in to enroll you in marketing.
          Official contest entries are currently closed.
        </p>
        <p>
          <strong>Service providers.</strong> Neon hosts the authentication and trivia
          records; Vercel hosts the website. Formspree handles contact and shirt requests.
          When fulfilling an accepted order or prize, we share necessary delivery
          information with the print and delivery providers, including Gelato, as needed
          for fulfillment. Participant email addresses are not published in trivia
          rankings or sent to website analytics.
        </p>
        <p>
          <strong>Optional analytics.</strong> With your permission, we use Google
          Analytics to measure visits, page navigation, and general site usage.
          Google may use cookies and process browser, device, and approximate
          location information. Analytics are not required to browse or
          request a shirt. We do not send shirt-request or contact form
          contents to Google Analytics, and we disable advertising personalization
          and Google Signals in our analytics configuration. Use Analytics
          preferences in the site footer to accept or decline analytics or
          change your choice. Learn more about{" "}
          <a className="font-medium underline" href="https://policies.google.com/technologies/partner-sites">
            how Google uses data from partner sites
          </a>.
        </p>
        <p>
          <strong>What we never collect.</strong> We never ask for card numbers,
          passwords, or other sensitive payment information through this site.
        </p>
        <p>
          <strong>Retention.</strong> Request and contact emails are kept only
          as long as needed to answer and fulfil your request — up to 24
          months — and then deleted. Trivia account and entry records are retained
          only as needed to operate accounts, administer contests, prevent duplicate
          entries, resolve prize claims and respond to deletion requests.
        </p>
        <p>
          <strong>Your choices.</strong> You can ask what we hold about you or
          request deletion at any time: email{" "}
          <a className="font-medium underline" href="mailto:shirtnerdxl@gmail.com">
            shirtnerdxl@gmail.com
          </a>{" "}
          or use the{" "}
          <a className="font-medium underline" href="/contact">
            contact form
          </a>
          .
        </p>
      </div>
    </Container>
  );
}
