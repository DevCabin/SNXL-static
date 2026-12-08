import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import SectionTitle from "@/components/ui/SectionTitle";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How ShirtNerdXL handles the information you send through its request forms.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <Container className="max-w-3xl py-14 md:py-20">
      <SectionTitle>Privacy policy</SectionTitle>
      <div className="mt-6 space-y-4 text-sm leading-7 text-ink/80">
        <p>
          This website is a catalog with request forms. There is no account
          system and no advertising trackers installed by us.
        </p>
        <p>
          <strong>What we collect.</strong> When you send a request or contact
          form we receive the information you type: your name, email address,
          the shirt size/color you selected, the product reference, and any
          notes you add.
        </p>
        <p>
          <strong>How it is handled.</strong> Forms are delivered by Formspree,
          our form processor. Submissions are emailed to us so we can answer
          your request. We do not sell your information or use it for automated marketing.
        </p>
        <p>
          <strong>Online orders.</strong> Where checkout is offered, we collect your contact and shipping information to quote delivery and fulfill your purchase. Stripe processes payments and receives the details needed for checkout and tax. Gelato receives the delivery details needed to quote and fulfill your order. We don’t receive your card number.
        </p>
        <p>
          <strong>What we never collect.</strong> We never ask for card numbers,
          passwords, or other sensitive payment information through this site.
        </p>
        <p>
          <strong>Retention.</strong> Request and contact emails are kept only
          as long as needed to answer and fulfil your request — up to 24
          months — and then deleted.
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
