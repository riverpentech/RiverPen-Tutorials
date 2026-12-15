"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionDuration, motionEaseOut } from "@/lib/motion";
import {
  ArrowRight,
  Briefcase,
  Check,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "@/lib/notifications";

import { useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { updateMyProfile } from "@/files/instructor.functions";
import { useAuth } from "@/lib/auth-context";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const BIO_MAX_LENGTH = 500;

type ProfileUser = {
  id?: string;
  email?: string;
  full_name?: string;
  headline?: string;
  bio?: string;
  phone?: string;
  role?: string;
  is_instructor?: boolean;
  account_status?: string;
};

type ProfileFormValues = {
  full_name: string;
  headline: string;
  bio: string;
  phone: string;
};

export default function ProfilePage() {
  const { user, refresh } = useAuth();
  return <ProfileForm key={user?.id ?? "profile"} user={user} refresh={refresh} />;
}

function getInitials(name: string, email?: string) {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).slice(0, 2);
    return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  }
  return (email?.[0] ?? "R").toUpperCase();
}

function ProfileForm({
  user,
  refresh,
}: {
  user: ProfileUser | null | undefined;
  refresh: () => Promise<void> | void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const initialValues = useMemo<ProfileFormValues>(
    () => ({
      full_name: user?.full_name || "",
      headline: user?.headline || "",
      bio: user?.bio || "",
      phone: user?.phone || "",
    }),
    [user?.full_name, user?.headline, user?.bio, user?.phone],
  );

  const [form, setForm] = useState<ProfileFormValues>(initialValues);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const refreshProfile = async () => {
    setRefreshing(true);
    try {
      await refresh();
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  const isDirty =
    form.full_name !== initialValues.full_name ||
    form.headline !== initialValues.headline ||
    form.bio !== initialValues.bio ||
    form.phone !== initialValues.phone;

  const mutation = useMutation({
    mutationFn: () => updateMyProfile({ data: form }),
    onSuccess: async () => {
      toast.success("Profile updated.");
      await refreshProfile();
      queryClient.invalidateQueries();
    },
    onError: (error: Error) =>
      toast.error(error?.message || "Your profile could not be saved."),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty || mutation.isPending) return;
    mutation.mutate();
  };

  const handleReset = () => {
    setForm(initialValues);
  };

  const isInstructor = Boolean(user?.is_instructor) || user?.role === "ADMIN";
  const roleLabel =
    user?.role === "ADMIN"
      ? "Administrator"
      : isInstructor
        ? "Instructor"
        : "Learner";
  const initials = getInitials(form.full_name, user?.email);

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.06,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : motionDuration.content,
        ease: motionEaseOut,
      },
    },
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="space-y-6"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          eyebrow="Account"
          title="Profile and settings"
        />
      </motion.div>

      {refreshFailed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p>Your profile was saved, but the displayed account information could not be refreshed.</p>
          <Button type="button" size="sm" variant="outline" disabled={refreshing} onClick={() => void refreshProfile()}>
            {refreshing ? "Refreshing…" : "Retry refresh"}
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Left Column: Profile Form */}
        <motion.form
          variants={itemVariants}
          onSubmit={handleSubmit}
          className="surface overflow-hidden"
        >
          <div className="border-b border-border/70 px-6 py-4">
            <h2 className="font-heading text-base font-bold tracking-tight">
              Public profile
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              This information appears on your certificates, discussions, and course interactions.
            </p>
          </div>

          <div className="grid gap-5 p-6 sm:grid-cols-2">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <Label htmlFor="full_name" className="text-xs font-medium">
                Full name
              </Label>
              <div className="relative mt-1.5">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="full_name"
                  placeholder="Your full name"
                  value={form.full_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      full_name: event.target.value,
                    }))
                  }
                  className="pl-9 transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Headline */}
            <div className="sm:col-span-2">
              <Label htmlFor="headline" className="text-xs font-medium">
                Headline
              </Label>
              <div className="relative mt-1.5">
                <Briefcase
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="headline"
                  placeholder="e.g. Full-stack engineer and technical mentor"
                  value={form.headline}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      headline: event.target.value,
                    }))
                  }
                  className="pl-9 transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <Label htmlFor="phone" className="text-xs font-medium">
                Phone number
              </Label>
              <div className="relative mt-1.5">
                <Phone
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="phone"
                  type="tel"
                  placeholder="07xx xxx xxx"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                  className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Email (Read-only context field) */}
            <div>
              <Label htmlFor="email_readonly" className="text-xs font-medium">
                Email address
              </Label>
              <div className="relative mt-1.5">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
                />
                <Input
                  id="email_readonly"
                  value={user?.email || ""}
                  disabled
                  readOnly
                  className="bg-muted/40 pl-9 text-muted-foreground opacity-80"
                />
              </div>
            </div>

            {/* Bio */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="bio" className="text-xs font-medium">
                  About you
                </Label>
                <span
                  className={`text-[11px] tabular-nums ${
                    form.bio.length > BIO_MAX_LENGTH * 0.9
                      ? "text-brand-amber"
                      : "text-muted-foreground"
                  }`}
                >
                  {form.bio.length}/{BIO_MAX_LENGTH}
                </span>
              </div>
              <Textarea
                id="bio"
                rows={5}
                maxLength={BIO_MAX_LENGTH}
                placeholder="Share a brief summary of your background, interests, or what you're currently building..."
                value={form.bio}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    bio: event.target.value,
                  }))
                }
                className="mt-1.5 resize-y transition-colors focus-visible:border-brand-blue"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-6 py-4">
            <div className="min-h-5">
              <AnimatePresence mode="wait">
                {isDirty ? (
                  <motion.span
                    key="unsaved"
                    initial={{ opacity: 0, x: prefersReducedMotion ? 0 : -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: prefersReducedMotion ? 0 : -6 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-amber"
                  >
                    <span className="size-1.5 rounded-full bg-brand-amber" />
                    Unsaved changes
                  </motion.span>
                ) : (
                  <motion.span
                    key="synced"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <Check className="size-3.5 text-success" />
                    All changes saved
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2.5">
              <AnimatePresence>
                {isDirty && (
                  <motion.div
                    initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.95 }}
                    transition={{ duration: 0.18 }}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleReset}
                      disabled={mutation.isPending}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Discard
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button
                type="submit"
                size="sm"
                disabled={!isDirty || mutation.isPending}
                className="rounded-md bg-brand-blue text-primary-foreground transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98] disabled:opacity-50"
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </div>
        </motion.form>

        {/* Right Column: Live Identity Preview & Security */}
        <motion.div variants={itemVariants} className="space-y-4">
          {/* Live Identity & Account Card */}
          <div className="surface overflow-hidden">
            <div className="relative h-16 bg-gradient-to-r from-brand-blue/20 via-brand-blue-soft/10 to-brand-amber/15">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(color-mix(in_srgb,var(--foreground)_8%,transparent)_1px,transparent_1px)] [background-size:14px_14px]"
              />
            </div>

            <div className="px-5 pb-5">
              {/* Monogram Avatar */}
              <div className="-mt-8 mb-3 flex items-end justify-between">
                <div className="flex size-16 items-center justify-center rounded-2xl border-4 border-card bg-background font-heading text-lg font-bold tracking-tight text-brand-blue-soft shadow-sm">
                  {initials}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={user?.account_status || "active"} />
                  <span className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">
                    {roleLabel}
                  </span>
                </div>
              </div>

              {/* Live Preview Text */}
              <div>
                <p className="font-heading text-base font-bold tracking-tight text-foreground">
                  {form.full_name.trim() || "Unnamed User"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {form.headline.trim() || "Add a headline to introduce yourself"}
                </p>
                <p className="mt-2 truncate text-xs text-muted-foreground/80">
                  {user?.email}
                </p>
              </div>

              {form.bio.trim() && (
                <p className="mt-3 line-clamp-3 rounded-lg border border-border/60 bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
                  {form.bio.trim()}
                </p>
              )}

              {/* Security Link */}
              <div className="mt-5 border-t border-border/70 pt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Security
                </p>
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2.5 font-medium text-foreground">
                    <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <ShieldCheck className="size-4" />
                    </span>
                    <span>
                      <span className="block">Two-factor authentication</span>
                      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                        Not available yet
                      </span>
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Instructor Application Card */}
          {!isInstructor && (
            <div className="surface group relative overflow-hidden p-5 transition-colors duration-200 hover:border-brand-amber/40">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-brand-amber/10 blur-2xl"
              />
              <div className="relative">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-brand-amber/25 bg-brand-amber/10 text-brand-amber">
                    <GraduationCap className="size-4" />
                  </span>
                  <p className="font-heading text-sm font-bold tracking-tight">
                    Teach on RiverPen
                  </p>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  Share your expertise by publishing structured courses. Apply with your professional background and credentials.
                </p>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className=" group/btn mt-4 w-full rounded-md transition-all duration-200 hover:border-brand-amber/50 hover:bg-brand-amber/10"
                >
                  <Link href="/instructor/apply">
                    Start an application
                    <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
