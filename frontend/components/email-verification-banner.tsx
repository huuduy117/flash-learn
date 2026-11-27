"use client";

import { useState } from "react";
import { MailCheck, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import authService from "@/services/auth.service";
import { Button } from "@/components/ui/button";

export function EmailVerificationBanner() {
  const { user, refreshProfile } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (!user || user.emailVerified !== false || dismissed) {
    return null;
  }

  const handleResend = async () => {
    setSending(true);
    try {
      const result = await authService.resendVerification();
      if (result.alreadyVerified) {
        await refreshProfile();
        toast.success("Your email is already verified.");
      } else {
        setSent(true);
        toast.success("Verification email sent. Check your inbox.");
      }
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          "Could not send verification email right now.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5 text-sm">
        <MailCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
          strokeWidth={1.5}
        />
        <div>
          <p className="font-medium text-foreground">
            Verify your email address
          </p>
          <p className="text-xs text-muted-foreground">
            {sent
              ? `We sent a new confirmation link to ${user.email}.`
              : `Confirm ${user.email} so you can recover your account if needed.`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResend}
          disabled={sending || sent}
          className="h-8 rounded-lg text-xs"
        >
          {sending ? "Sending…" : sent ? "Email sent" : "Resend email"}
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss verification notice"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
