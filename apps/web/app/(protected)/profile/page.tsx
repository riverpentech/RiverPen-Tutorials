"use client";

import { useMutation, useQueryClient } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { useState } from "react";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { updateMyProfile } from "@/files/instructor.functions";
import { useAuth } from "@/lib/auth-context";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ProfilePage() {
  const { user, refresh } = useAuth();
  return <ProfileForm key={user?.id ?? "profile"} user={user} refresh={refresh} />;
}

function ProfileForm({ user, refresh }) {
  const [form, setForm] = useState(() => ({
    full_name: user?.full_name || "",
    headline: user?.headline || "",
    bio: user?.bio || "",
    phone: user?.phone || "",
  }));
  const save = (updateMyProfile);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => save({ data: form }),
    onSuccess: async () => {
      toast.success("Profile updated.");
      await refresh();
      queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error?.message || "Your profile could not be saved."),
  });

  const isInstructor = Boolean(user?.is_instructor) || user?.role === "ADMIN";

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Profile and settings" description="How you appear across RiverPen." />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="surface p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                value={form.full_name}
                onChange={(event) => setForm((current) => ({ ...current, full_name: event.target.value }))}
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="headline">Headline</Label>
              <Input
                id="headline"
                placeholder="e.g. Frontend engineer and mentor"
                value={form.headline}
                onChange={(event) => setForm((current) => ({ ...current, headline: event.target.value }))}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                placeholder="07xx xxx xxx"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="bio">About you</Label>
              <Textarea
                id="bio"
                rows={5}
                value={form.bio}
                onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
                className="mt-1.5"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="surface p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Account</p>
            <p className="mt-3 text-sm font-semibold">{user?.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={user?.account_status || "active"} />
              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">
                {user?.role === "ADMIN" ? "Administrator" : isInstructor ? "Instructor" : "Learner"}
              </span>
            </div>
            <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
              <Link href="/mfa" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <ShieldCheck className="h-4 w-4" /> Two-factor authentication
              </Link>
            </div>
          </div>

          {!isInstructor && (
            <div className="surface p-5">
              <p className="flex items-center gap-2 font-heading text-sm font-bold">
                <GraduationCap className="h-4 w-4 text-accent" /> Teach on RiverPen
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Apply with your professional background and credentials. An administrator verifies every application.
              </p>
              <Button asChild size="sm" className="mt-4 w-full">
                <Link href="/instructor/apply">Start an application</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}