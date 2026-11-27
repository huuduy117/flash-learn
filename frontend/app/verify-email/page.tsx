"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import authService from "@/services/auth.service";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BrandMark } from "@/components/brand-mark";

const verifyRequests = new Map<string, Promise<{ message: string }>>();

/**
 * Deduplicate verification calls per token so Strict Mode double-mounts or
 * auth hydration never fire the single-use verification token twice.
 */
function verifyTokenOnce(token: string): Promise<{ message: string }> {
  let pending = verifyRequests.get(token);
  if (!pending) {
    pending = authService.verifyEmail(token).catch((err) => {
      verifyRequests.delete(token);
      throw err;
    });
    verifyRequests.set(token, pending);
  }
  return pending;
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const { isAuthenticated, refreshProfile } = useAuth();

  const [status, setStatus] = useState<"loading" | "verified" | "error">(
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState(
    token
      ? "Verifying your email address…"
      : "This verification link is missing a valid token.",
  );

  useEffect(() => {
    if (!token) return;
    let active = true;

    verifyTokenOnce(token)
      .then(async (res) => {
        if (!active) return;
        setStatus("verified");
        setMessage(res.message || "Your email address has been verified.");
        void refreshProfile();
      })
      .catch((error: any) => {
        if (!active) return;
        setStatus("error");
        setMessage(
          error?.response?.data?.message ||
            "This verification link is invalid or has expired.",
        );
      });

    return () => {
      active = false;
    };
  }, [token, refreshProfile]);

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
              {status === "loading"
                ? "Verifying email"
                : status === "verified"
                  ? "Email verified"
                  : "Verification failed"}
            </CardTitle>
            <CardDescription>{message}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            {status === "loading" && (
              <Loader2
                className="h-6 w-6 animate-spin text-primary"
                strokeWidth={1.5}
              />
            )}
            {status === "verified" && (
              <CheckCircle2
                className="h-7 w-7 text-primary"
                strokeWidth={1.5}
              />
            )}
            {status === "error" && (
              <XCircle
                className="h-7 w-7 text-destructive"
                strokeWidth={1.5}
              />
            )}

            <Button asChild className="h-10 w-full rounded-lg">
              <Link href={isAuthenticated ? "/" : "/login"}>
                {isAuthenticated ? "Return to library" : "Go to sign in"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
