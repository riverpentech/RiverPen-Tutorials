"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthApiError, signUp } from "@/lib/auth-client";
import {
  AuthDivider,
  AuthHeading,
  Field,
  FormError,
  primaryButtonClass,
} from "@/lib/authparts";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { PasswordInput } from "./PasswordInput";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = {
  fullName?: string;
  email?: string;
  password?: string;
  terms?: string;
};

export function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [verificationEmailFailed, setVerificationEmailFailed] =
    React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const googleError = searchParams.get("oauthError") === "google";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setVerificationEmailFailed(false);

    const nextErrors: Errors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = "Enter your full name.";
    }
    if (!EMAIL_RE.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      nextErrors.password = "Use at least 8 characters.";
    }
    if (!acceptedTerms) {
      nextErrors.terms = "You need to agree to the terms to continue.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        acceptedTerms,
      });
      router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
    } catch (error) {
      setFormError(
        error instanceof AuthApiError
          ? error.message
          : "Unable to create your account right now. Please try again.",
      );
      setVerificationEmailFailed(
        error instanceof AuthApiError &&
          error.code === "VERIFICATION_EMAIL_FAILED",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading
        title="Create your account"
        description="Start learning with RiverPen Tutorials."
      />
      <FormError
        message={
          formError ??
          (googleError
            ? "Google sign-up could not be completed. Please try again."
            : null)
        }
      />
      {verificationEmailFailed && (
        <p className="mb-4 text-sm">
          <Link
            href={`/verify-email?email=${encodeURIComponent(email.trim())}`}
            className="text-brand-blue-soft hover:underline"
          >
            Request another verification link
          </Link>
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field id="fullName" label="Full name" error={errors.fullName}>
          <Input
            id="fullName"
            autoComplete="name"
            maxLength={120}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? "fullName-error" : undefined}
            className="h-11"
          />
        </Field>

        <Field id="email" label="Email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="h-11"
          />
        </Field>

        <Field
          id="password"
          label="Password"
          error={errors.password}
          hint="At least 8 characters."
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : "password-hint"}
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-start gap-2.5">
            <input
              id="terms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              aria-invalid={Boolean(errors.terms)}
              aria-describedby={errors.terms ? "terms-error" : undefined}
              className="mt-1 size-4 rounded border-border accent-brand-blue"
            />
            <label
              htmlFor="terms"
              className="text-sm leading-snug text-foreground-muted"
            >
              I agree to the{" "}
              <Link href="/terms" className="text-brand-blue-soft hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-brand-blue-soft hover:underline">
                Privacy Policy
              </Link>
              .
            </label>
          </div>
          {errors.terms ? (
            <p id="terms-error" className="text-xs text-danger">
              {errors.terms}
            </p>
          ) : null}
        </div>

        <GoogleSignInButton flow="signup" acceptedTerms={acceptedTerms} />
        {!acceptedTerms ? (
          <p className="-mt-2 text-xs text-foreground-muted">
            Accept the terms above to continue with Google.
          </p>
        ) : null}
        <AuthDivider>or sign up with email</AuthDivider>

        <Button
          type="submit"
          disabled={loading}
          className={primaryButtonClass}
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : null}
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        Already have an account?{" "}
        <Link href="/signin" className="text-brand-blue-soft hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
