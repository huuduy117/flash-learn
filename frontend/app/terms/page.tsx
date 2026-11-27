import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--paper-bg)] text-foreground">
      <header className="border-b border-border/80">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="text-base font-medium tracking-tight">
              FlashLearn
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12">
        <p className="font-mono text-xs text-muted-foreground">
          Effective date: November 27, 2026
        </p>
        <h1 className="mt-2 text-3xl font-medium tracking-tight">
          Terms of Service
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          These Terms of Service govern your access to and use of FlashLearn,
          including our spaced-repetition study workspace, deck authoring tools,
          and AI-assisted study features.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-foreground/90">
          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              1. Accounts &amp; Security
            </h2>
            <p className="text-muted-foreground">
              You are responsible for keeping your credentials confidential and
              for all activity under your account. You must provide an accurate
              email address and verify it when prompted so we can deliver
              security notices and password recovery links.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              2. User Content &amp; Ownership
            </h2>
            <p className="text-muted-foreground">
              You retain ownership of all flashcards, notes, uploaded documents,
              and study decks you create in FlashLearn. You grant us only the
              limited technical license needed to store, display, back up, and
              process your content to operate the service (including generating
              cards or explanations when you invoke AI features).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              3. Acceptable Use &amp; Fair Quota
            </h2>
            <p className="text-muted-foreground">
              You agree not to abuse, scrape, overload, or bypass rate limits
              and usage quotas on our API or AI endpoints, nor upload unlawful,
              infringing, or malicious material. We may suspend accounts that
              automate bulk requests or attempt unauthorized access.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              4. AI-Generated Output Disclaimer
            </h2>
            <p className="text-muted-foreground">
              AI-generated flashcards, explanations, translations, practice
              feedback, and learning paths are provided for educational support
              only and may contain inaccuracies. Always review generated cards
              before relying on them for exams, medical, legal, or professional
              decisions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              5. Paid Plans, Renewals &amp; Cancellations
            </h2>
            <p className="text-muted-foreground">
              When paid subscription tiers are active, billing terms, prices,
              and quota allowances are displayed clearly prior to checkout.
              Recurring subscriptions renew automatically unless cancelled before
              the end of the current billing period. Cancellation stops future
              charges while keeping access active through the paid period.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              6. Termination &amp; Data Deletion
            </h2>
            <p className="text-muted-foreground">
              You may delete your account at any time from Settings. Deletion
              permanently removes your user profile, decks, cards, and review
              logs in accordance with our Privacy Policy.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              7. Limitation of Liability
            </h2>
            <p className="text-muted-foreground">
              FlashLearn is provided on an &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; basis without warranties of uninterrupted uptime
              or specific learning outcomes. To the fullest extent permitted by
              law, our aggregate liability is limited to amounts you paid for
              the service in the preceding 12 months.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
