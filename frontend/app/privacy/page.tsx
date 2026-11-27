import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          This Privacy Policy explains what personal data FlashLearn collects,
          why we process it, which service providers handle it, and how you can
          control or delete your information.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-foreground/90">
          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              1. Information We Collect
            </h2>
            <p className="text-muted-foreground">
              We collect account details you provide (name, email address,
              hashed password or Google OAuth identifier, optional avatar), your
              learning content (decks, flashcards, uploaded study notes), and
              spaced-repetition activity (review ratings, intervals, streaks,
              and session logs). We also record technical metadata such as IP
              address and user agent for security and refresh-token protection.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              2. How We Use Information
            </h2>
            <p className="text-muted-foreground">
              We process your data strictly to authenticate sessions, schedule
              SM-2 reviews, deliver transactional emails (account verification
              and password resets), prevent abuse, and run AI-assisted workflows
              that you explicitly trigger. We do not sell your personal data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              3. AI Features &amp; Service Providers
            </h2>
            <p className="text-muted-foreground">
              When you use AI deck generation, card explanations, Practice
              Coach, or learning path generation, only the necessary card
              content, prompt, or extracted note excerpt is sent to our AI
              inference gateway (OpenRouter and its model providers). We also
              rely on Supabase (PostgreSQL &amp; avatar storage) and Resend
              (transactional email delivery) under strict access controls.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              4. Authentication Cookies
            </h2>
            <p className="text-muted-foreground">
              FlashLearn uses essential httpOnly cookies (<code>fl_access</code>,{" "}
              <code>fl_refresh</code>, and <code>fl_session</code>) to maintain
              signed-in sessions securely without exposing tokens to browser
              scripts. Local storage is used only for UI preferences such as
              theme and reminder toggles.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              5. Retention &amp; Your Rights
            </h2>
            <p className="text-muted-foreground">
              Your account and decks remain stored while your account is active.
              You can sign out of all active devices or permanently delete your
              account and all associated decks, cards, and review logs at any
              time from Settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-medium text-foreground">
              6. Security
            </h2>
            <p className="text-muted-foreground">
              Passwords are salted and hashed with bcrypt, refresh and
              verification tokens are stored only as SHA-256 hashes with replay
              protection, and traffic is protected with TLS, CORS, CSRF origin
              checks, and security headers.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
