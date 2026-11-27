"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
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

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const isPasswordValid = password.length >= 8 && password.length <= 72;
  const passwordsMatch = password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isPasswordValid || !passwordsMatch) return;

    setIsSubmitting(true);
    try {
      await authService.resetPassword(token, password);
      setDone(true);
      toast.success("Password updated successfully.");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          "Reset link is invalid or has expired.",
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
              {done ? "Password updated" : "Choose a new password"}
            </CardTitle>
            <CardDescription>
              {done
                ? "Your password has been updated and older sessions have been signed out."
                : "Enter a new password for your FlashLearn account."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="space-y-5">
                <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 p-4 text-sm text-foreground">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-primary"
                    strokeWidth={1.5}
                  />
                  <span>You can now sign in with your new password.</span>
                </div>
                <Button asChild className="h-10 w-full rounded-lg">
                  <Link href="/login">Continue to sign in</Link>
                </Button>
              </div>
            ) : !token ? (
              <div className="space-y-4 text-center text-sm text-muted-foreground">
                <p>This password reset link is missing a valid token.</p>
                <Button asChild variant="outline" className="h-10 w-full rounded-lg">
                  <Link href="/forgot-password">Request a new reset link</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="new-password">New password</FieldLabel>
                    <div className="relative">
                      <Input
                        id="new-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="At least 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                        )}
                        <span className="sr-only">
                          {showPassword ? "Hide password" : "Show password"}
                        </span>
                      </Button>
                    </div>
                    {password && !isPasswordValid && (
                      <p className="mt-1 text-xs text-destructive">
                        Password must be 8–72 characters.
                      </p>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="confirm-password">
                      Confirm password
                    </FieldLabel>
                    <Input
                      id="confirm-password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Re-enter your new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    {confirmPassword && !passwordsMatch && (
                      <p className="mt-1 text-xs text-destructive">
                        Passwords do not match.
                      </p>
                    )}
                  </Field>
                </FieldGroup>

                <Button
                  type="submit"
                  className="mt-6 h-10 w-full rounded-lg"
                  disabled={!isPasswordValid || !passwordsMatch || isSubmitting}
                >
                  {isSubmitting ? "Updating password…" : "Update password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
