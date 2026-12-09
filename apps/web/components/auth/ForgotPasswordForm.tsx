"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthApiError, requestPasswordReset } from "@/lib/auth-client";
import { AuthHeading, Field, FormError, primaryButtonClass } from "@/lib/authparts";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const result = await requestPasswordReset(email.trim());
      setMessage(result.message);
    } catch (requestError) {
      setError(
        requestError instanceof AuthApiError
          ? requestError.message
          : "Unable to request a password reset right now.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading
        title="Forgot password?"
        description="Enter your email and we will send reset instructions if an account exists."
      />
      <FormError message={error} />
      {message && (
        <p role="status" className="mb-4 text-sm text-foreground-muted">
          {message}
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <Field id="email" label="Email">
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
        <Button type="submit" disabled={loading} className={primaryButtonClass}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : null}
          Send reset link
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
