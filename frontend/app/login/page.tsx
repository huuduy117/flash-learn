"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/auth-context";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { BrandMark } from "@/components/brand-mark";
import { GoogleOAuthButton } from "@/components/oauth-google-button";
import { DemoAccountCard } from "@/components/demo-account-card";

const sanitizeNext = (raw: string | null): string => {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
};

const OAUTH_ERRORS: Record<string, string> = {
  oauth_failed: "Google sign-in could not be completed. Please try again.",
  oauth_not_configured: "Google sign-in is not configured on this server.",
  oauth_unverified_email:
    "Your Google account email is not verified. Please use email and password.",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get("next"));
  const oauthError = searchParams.get("error");

  const { login, isAuthenticated, isInitializing } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleAutoFill = (fillEmail: string, fillPass: string) => {
    setEmail(fillEmail);
    setPassword(fillPass);
  };

  useEffect(() => {
    if (oauthError && OAUTH_ERRORS[oauthError]) {
      toast({
        title: "Sign in failed",
        description: OAUTH_ERRORS[oauthError],
        variant: "destructive",
      });
    }
  }, [oauthError, toast]);

  useEffect(() => {
    if (!isInitializing && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [isAuthenticated, isInitializing, router, nextPath]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;

    setIsLoading(true);
    try {
      await login(email, password);
    } catch (error: any) {
      toast({
        title: "Sign in failed",
        description: error.response?.data?.message || "Invalid email or password",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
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
            <CardTitle className="text-2xl font-medium">Sign in</CardTitle>
            <CardDescription>
              Continue your spaced-repetition queue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleOAuthButton nextPath={nextPath} disabled={isLoading} />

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
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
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
                </Field>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="remember"
                      checked={rememberMe}
                      onCheckedChange={(checked) =>
                        setRememberMe(checked as boolean)
                      }
                    />
                    <Label htmlFor="remember" className="text-sm font-normal">
                      Keep me signed in
                    </Label>
                  </div>
                  <Link
                    href="/forgot-password"
                    className="text-sm text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </FieldGroup>

              <Button
                type="submit"
                className="mt-6 h-10 w-full rounded-lg"
                disabled={!email.trim() || !password.trim() || isLoading}
              >
                {isLoading ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">
                Don&apos;t have an account?{" "}
              </span>
              <Link
                href="/register"
                className="font-medium text-primary hover:underline"
              >
                Sign up
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
      <DemoAccountCard onFill={handleAutoFill} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
