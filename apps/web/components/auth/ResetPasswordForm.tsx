"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthApiError, resetPassword } from "@/lib/auth-client";
import {
  AuthHeading,
  Field,
  FormError,
  primaryButtonClass,
} from "@/lib/authparts";
import { PasswordInput } from "./PasswordInput";

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError("This reset link is invalid or has expired.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password });
      router.replace("/signin?reset=success");
    } catch (requestError) {
      setError(
        requestError instanceof AuthApiError
          ? requestError.message
          : "Unable to reset your password right now.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AuthHeading
        title="Choose a new password"
        description="Use at least 8 characters."
      />
      <FormError message={error} />
      <form onSubmit={onSubmit} className="space-y-4">
        <Field id="password" label="New password">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Field id="confirmPassword" label="Confirm password">
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            maxLength={128}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="h-11"
          />
        </Field>
        <Button type="submit" disabled={loading} className={primaryButtonClass}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : null}
          Reset password
        </Button>
      </form>
      {!token && (
        <p className="mt-6 text-center text-sm">
          <Link
            href="/forgot-password"
            className="text-brand-blue-soft hover:underline"
          >
            Request another reset link
          </Link>
        </p>
      )}
    </div>
  );
}
