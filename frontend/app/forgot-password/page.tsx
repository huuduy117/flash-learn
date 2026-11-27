"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import authService from "@/services/auth.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { BrandMark } from "@/components/brand-mark";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setIsSubmitting(true);
    try {
      await authService.forgotPassword(trimmed);
      setSubmitted(true);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          "Could not send reset link. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5 text-foreground">
            <BrandMark className="h-7 w-7" />
            <span className="text-lg font-medium tracking-tight">FlashLearn</span>
          </Link>
        </div>

        <Card className="border-border bg-card shadow-none">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-medium">
              {submitted ? "Check your inbox" : "Reset password"}
            </CardTitle>
            <CardDescription>
              {submitted
                ? "If an account matches that email, we sent a one-time reset link valid for 1 hour."
                : "Enter your email address and we'll send you a reset link."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submitted ? (
              <div className="space-y-5">
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  <MailCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    strokeWidth={1.5}
                  />
                  <span>
                    Didn&apos;t receive an email? Check your spam folder or try
                    another address.
                  </span>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-full rounded-lg"
                  onClick={() => setSubmitted(false)}
                >
                  Try another email
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </Field>
                </FieldGroup>

                <Button
                  type="submit"
                  className="mt-6 h-10 w-full rounded-lg"
                  disabled={!email.trim() || isSubmitting}
                >
                  {isSubmitting ? "Sending link…" : "Send reset link"}
                </Button>
              </form>
            )}

            <div className="mt-6 text-center text-sm">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Back to sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
