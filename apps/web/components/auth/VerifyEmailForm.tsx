"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AuthApiError,
  resendVerification,
  verifyEmail,
} from "@/lib/auth-client";
import {
  AuthHeading,
  Field,
  FormError,
  primaryButtonClass,
} from "@/lib/authparts";

export function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const initialEmail = searchParams.get("email") ?? "";
  const [email, setEmail] = React.useState(initialEmail);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);
  const [resending, setResending] = React.useState(false);

  async function onVerify() {
    if (!token) {
      setError("This verification link is missing or invalid.");
      return;
    }

    setError(null);
    setVerifying(true);
    try {
      await verifyEmail(token);
      router.replace("/dashboard");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof AuthApiError
          ? requestError.message
          : "Unable to verify your email right now.",
      );
    } finally {
      setVerifying(false);
    }
  }

  async function onResend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setResending(true);

    try {
      const result = await resendVerification(email.trim());
      setMessage(result.message);
    } catch (requestError) {
      setError(
        requestError instanceof AuthApiError
          ? requestError.message
          : "Unable to request a verification email right now.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <div>
      <AuthHeading
        title="Verify your email"
        description="Use the verification link we sent to your inbox."
      />
      <FormError message={error} />
      {message && (
        <p role="status" className="mb-4 text-sm text-foreground-muted">
          {message}
        </p>
      )}
      {token && (
        <Button
          type="button"
          disabled={verifying}
          onClick={onVerify}
          className={primaryButtonClass}
        >
          {verifying ? <Loader2 className="size-4 animate-spin" /> : null}
          Verify email address
        </Button>
      )}
      <form onSubmit={onResend} className="mt-6 space-y-4">
        <Field id="email" label="Resend verification link">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11"
          />
        </Field>
        <Button type="submit" disabled={resending} variant="outline" className="w-full">
          {resending ? <Loader2 className="size-4 animate-spin" /> : null}
          Resend link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-foreground-muted">
        <Link href="/signin" className="text-brand-blue-soft hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
