"use client";

import { Button } from "@/components/ui/button";

type GoogleSignInButtonProps = {
  flow: "login" | "signup";
  acceptedTerms?: boolean;
  next?: string | null;
};

export function GoogleSignInButton({
  flow,
  acceptedTerms = false,
  next,
}: GoogleSignInButtonProps) {
  const enabled = flow !== "signup" || acceptedTerms;
  const query = new URLSearchParams({
    flow,
    acceptedTerms: String(acceptedTerms),
  });
  if (next) query.set("next", next);

  return (
    <Button asChild variant="outline" className="h-11 w-full">
      <a
        href={`/api/auth/google/start?${query.toString()}`}
        aria-disabled={!enabled}
        tabIndex={enabled ? undefined : -1}
        onClick={(event) => {
          if (!enabled) event.preventDefault();
        }}
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
      >
        Continue with Google
      </a>
    </Button>
  );
}
