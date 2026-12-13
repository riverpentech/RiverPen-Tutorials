"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  Check,
  FileCheck2,
  GraduationCap,
  Loader2,
  Phone,
  RotateCcw,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";

import {
  useMutation,
  useQueryClient,
  useServerQuery,
} from "@/lib/legacy-api-compat";
import {
  getMyInstructorApplication,
  updateMyProfile,
} from "@/files/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";

const easeOutExpo = [0.22, 1, 0.36, 1] as const;
const BIO_MAX_LENGTH = 500;

type TeachingFormValues = {
  full_name: string;
  headline: string;
  bio: string;
  phone: string;
};

function getInitials(name: string, email?: string) {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).slice(0, 2);
    return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  }
  return (email?.[0] ?? "I").toUpperCase();
}

export default function InstructorProfileSettings() {
  const { data, isLoading } = useServerQuery(getMyInstructorApplication, [
    "my-application",
  ]);
  if (isLoading || !data) {
    return <LoadingBlock label="Loading your teaching profile" />;
  }
  return <InstructorProfileForm key={data.actor?.id ?? "profile"} data={data} />;
}

function InstructorProfileForm({ data }: { data: ApiRow }) {
  const prefersReducedMotion = useReducedMotion();

  const initialValues = useMemo<TeachingFormValues>(
    () => ({
      full_name: data.actor?.full_name || "",
      headline: data.actor?.headline || "",
      bio: data.actor?.bio || "",
      phone: data.actor?.phone || "",
    }),
    [
      data.actor?.full_name,
      data.actor?.headline,
      data.actor?.bio,
      data.actor?.phone,
    ],
  );

  const [form, setForm] = useState<TeachingFormValues>(initialValues);
  const queryClient = useQueryClient();

  const isDirty =
    form.full_name !== initialValues.full_name ||
    form.headline !== initialValues.headline ||
    form.bio !== initialValues.bio ||
    form.phone !== initialValues.phone;

  const mutation = useMutation({
    mutationFn: () => updateMyProfile({ data: form }),
    onSuccess: () => {
      toast.success("Teaching profile updated.");
      queryClient.invalidateQueries({ queryKey: ["my-application"] });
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

  const application = data.application;
  const isVerified = Boolean(data.isInstructor);
  const initials = getInitials(form.full_name, data.actor?.email);
  const docCount = application?.document_uris?.length || 0;
  const expYears = Number(application?.experience_years) || 0;

  const containerVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: prefersReducedMotion ? 0 : 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: prefersReducedMotion ? 0 : 0.38, ease: easeOutExpo },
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
          eyebrow="Teaching"
          title="Teaching profile"
          description="Customize how your instructor bio, credentials, and expertise appear to learners."
          actions={
            isVerified ? (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="group rounded-md transition-colors hover:border-primary/40"
              >
                <Link href="/instructor/courses">
                  Manage courses
                  <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
            ) : undefined
          }
        />
      </motion.div>

      {/* Verification Status Callout (if not yet verified) */}
      {!isVerified && (
        <motion.div
          variants={itemVariants}
          className="surface relative overflow-hidden p-5 sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-brand-amber/10 blur-2xl"
          />
          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-brand-amber/15 text-brand-amber">
                  <ShieldCheck className="size-4" />
                </span>
                <p className="font-heading text-sm font-bold tracking-tight">
                  Instructor verification
                </p>
                {application && <StatusBadge status={application.status} />}
              </div>
              <p className="text-sm text-muted-foreground">
                {application
                  ? `Your application is currently ${application.status.replace(/_/g, " ")}. You can prepare your public teaching bio below while awaiting verification.`
                  : "You have not applied to teach yet. Submit your credentials to unlock course publishing."}
              </p>

              {application?.review_note && (
                <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-brand-amber/30 bg-brand-amber/10 p-3 text-xs">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-brand-amber" />
                  <div>
                    <span className="font-semibold text-foreground">
                      Reviewer note:{" "}
                    </span>
                    <span className="text-muted-foreground">
                      {application.review_note}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <Button
              asChild
              size="sm"
              className="group shrink-0 rounded-md bg-brand-blue text-white glow-blue hover:bg-brand-blue-soft"
            >
              <Link href="/instructor/apply">
                {application ? "Review application" : "Apply to teach"}
                <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </Button>
          </div>
        </motion.div>
      )}

      {/* Main Split Layout: Form + Live Learner Preview */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Left Column: Editable Profile Form */}
        <motion.form
          variants={itemVariants}
          onSubmit={handleSubmit}
          className="surface overflow-hidden"
        >
          <div className="border-b border-border/70 px-6 py-4">
            <h2 className="font-heading text-base font-bold tracking-tight">
              Public instructor details
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Displayed on your course landing pages and instructor bio section.
            </p>
          </div>

          <div className="grid gap-5 p-6 sm:grid-cols-2">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <Label htmlFor="p-name" className="text-xs font-medium">
                Full name
              </Label>
              <div className="relative mt-1.5">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="p-name"
                  placeholder="Your public instructor name"
                  value={form.full_name}
                  onChange={(e) =>
                    setForm((curr) => ({ ...curr, full_name: e.target.value }))
                  }
                  className="pl-9 transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Headline */}
            <div className="sm:col-span-2">
              <Label htmlFor="p-headline" className="text-xs font-medium">
                Professional headline
              </Label>
              <div className="relative mt-1.5">
                <Briefcase
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="p-headline"
                  placeholder="e.g. Senior Systems Engineer & Technical Educator"
                  value={form.headline}
                  onChange={(e) =>
                    setForm((curr) => ({ ...curr, headline: e.target.value }))
                  }
                  className="pl-9 transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Phone */}
            <div className="sm:col-span-2 sm:max-w-xs">
              <Label htmlFor="p-phone" className="text-xs font-medium">
                Contact phone
              </Label>
              <div className="relative mt-1.5">
                <Phone
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="p-phone"
                  type="tel"
                  placeholder="07xx xxx xxx"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((curr) => ({ ...curr, phone: e.target.value }))
                  }
                  className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Used only for administrative &amp; payout coordination, never shown publicly.
              </p>
            </div>

            {/* Bio */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="p-bio" className="text-xs font-medium">
                  Instructor biography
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
                id="p-bio"
                rows={5}
                maxLength={BIO_MAX_LENGTH}
                placeholder="Introduce your background, teaching style, and practical experience to prospective learners..."
                value={form.bio}
                onChange={(e) =>
                  setForm((curr) => ({ ...curr, bio: e.target.value }))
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
                    <Check className="size-3.5 text-emerald-500" />
                    Profile up to date
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2.5">
              <AnimatePresence>
                {isDirty && (
                  <motion.div
                    initial={{
                      opacity: 0,
                      scale: prefersReducedMotion ? 1 : 0.95,
                    }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{
                      opacity: 0,
                      scale: prefersReducedMotion ? 1 : 0.95,
                    }}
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
                className="rounded-md bg-brand-blue text-white transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98] disabled:opacity-50"
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save profile"
                )}
              </Button>
            </div>
          </div>
        </motion.form>

        {/* Right Column: Live Learner Preview & Verified Credentials */}
        <motion.aside variants={itemVariants} className="space-y-4">
          {/* Live Learner Preview Card */}
          <div className="surface overflow-hidden">
            <div className="relative h-16 bg-gradient-to-r from-brand-blue/20 via-brand-blue-soft/10 to-brand-amber/15">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.08)_1px,transparent_1px)] [background-size:14px_14px]"
              />
              <span className="absolute right-3 top-3 rounded-full border border-border/70 bg-background/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur-xs">
                Learner view
              </span>
            </div>

            <div className="px-5 pb-5">
              <div className="-mt-8 mb-3 flex items-end justify-between">
                <div className="flex size-16 items-center justify-center rounded-2xl border-4 border-card bg-background font-heading text-lg font-bold tracking-tight text-brand-blue-soft shadow-sm">
                  {initials}
                </div>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                    <BadgeCheck className="size-3.5" />
                    Verified Instructor
                  </span>
                )}
              </div>

              <div>
                <p className="font-heading text-base font-bold tracking-tight text-foreground">
                  {form.full_name.trim() || "Instructor Name"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {form.headline.trim() ||
                    "Your professional headline appears here"}
                </p>
              </div>

              <p className="mt-3 line-clamp-4 rounded-lg border border-border/60 bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
                {form.bio.trim() ||
                  "Write a short biography to help learners understand your background and teaching approach."}
              </p>
            </div>
          </div>

          {/* Verified Application Credentials Summary */}
          {application && (
            <div className="surface p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-brand-blue/10 text-brand-blue-soft">
                    <GraduationCap className="size-4" />
                  </span>
                  <h3 className="font-heading text-sm font-bold tracking-tight">
                    Verified credentials
                  </h3>
                </div>
                <StatusBadge status={application.status} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-xs">
                <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Briefcase className="size-3" />
                    Expertise
                  </dt>
                  <dd className="mt-1 truncate font-semibold text-foreground">
                    {application.expertise || "—"}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Award className="size-3" />
                    Experience
                  </dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    {expYears} {expYears === 1 ? "year" : "years"}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Calendar className="size-3" />
                    Submitted
                  </dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    {formatDate(application.submitted_at)}
                  </dd>
                </div>

                <div className="rounded-lg border border-border/60 bg-background/50 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <FileCheck2 className="size-3" />
                    Documents
                  </dt>
                  <dd className="mt-1 font-semibold tabular-nums text-foreground">
                    {docCount} {docCount === 1 ? "file" : "files"} (private)
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </motion.aside>
      </div>
    </motion.div>
  );
}