"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function RegisterPage() {
  const router = useRouter();
  const { user, signup, isAuthenticated, isInitializing } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isInitializing && isAuthenticated) {
      router.replace(user?.onboardingCompleted === false ? "/onboarding" : "/");
    }
  }, [isAuthenticated, isInitializing, router, user?.onboardingCompleted]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim() || !agreeTerms)
      return;

    setIsLoading(true);
    try {
      await signup(name, email, password);
      toast({
        title: "Account created",
        description: "Let's set up your study goal and starter deck.",
      });
    } catch (error: any) {
      toast({
        title: "Could not create account",
        description:
          error.response?.data?.message || "Failed to create account",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isPasswordValid = password.length >= 8;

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
            <CardTitle className="text-2xl font-medium">Create an account</CardTitle>
            <CardDescription>
              Build language and knowledge decks with spaced repetition
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleOAuthButton disabled={isLoading} />

            <form onSubmit={handleSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="name">Full name</FieldLabel>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Alex Rivera"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </Field>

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
                      Password must be at least 8 characters
                    </p>
                  )}
                </Field>

                <div className="flex items-start gap-2">
                  <Checkbox
                    id="terms"
                    checked={agreeTerms}
                    onCheckedChange={(checked) =>
                      setAgreeTerms(checked as boolean)
                    }
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="terms"
                    className="text-sm font-normal leading-tight"
                  >
                    I agree to the{" "}
                    <Link
                      href="/terms"
                      className="text-primary hover:underline"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/privacy"
                      className="text-primary hover:underline"
                    >
                      Privacy Policy
                    </Link>
                  </Label>
                </div>
              </FieldGroup>

              <Button
                type="submit"
                className="mt-6 h-10 w-full rounded-lg"
                disabled={
                  !name.trim() ||
                  !email.trim() ||
                  !isPasswordValid ||
                  !agreeTerms ||
                  isLoading
                }
              >
                {isLoading ? "Creating account…" : "Create account"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">
                Already have an account?{" "}
              </span>
              <Link
                href="/login"
                className="font-medium text-primary hover:underline"
              >
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
