"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  Loader2,
  Lock,
  Phone,
  ShieldAlert,
  Sparkles,
  Upload,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  useMutation,
  useQueryClient,
  useServerQuery,
} from "@/lib/legacy-api-compat";
import {
  getMyInstructorApplication,
  submitInstructorApplication,
} from "@/files/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiUpload } from "@/lib/api-client";
import type { ApiRow } from "@/files/api-shapes";

const easeOutExpo = [0.22, 1, 0.36, 1] as const;
const MAX_DOCUMENTS = 6;
const MIN_BIO_LENGTH = 40;

type UploadedDoc = {
  id: string;
  name: string;
};

export default function ApplyPage() {
  const { data, isLoading } = useServerQuery(getMyInstructorApplication, [
    "my-application",
  ]);
  if (isLoading || !data) {
    return <LoadingBlock label="Loading your application" />;
  }
  return <ApplicationForm key={data.actor?.id ?? "application"} data={data} />;
}

function ApplicationForm({ data }: { data: ApiRow }) {
  const prefersReducedMotion = useReducedMotion();
  const application = data.application;

  const [form, setForm] = useState(() => ({
    full_name: application?.full_name || data.actor?.full_name || "",
    phone: application?.phone || data.actor?.phone || "",
    expertise: application?.expertise || "",
    bio: application?.bio || data.actor?.bio || "",
    qualifications: application?.qualifications || "",
    certifications: application?.certifications || "",
    experience_years: application?.experience_years || 0,
    photo_url: application?.photo_url || data.actor?.avatarUrl || "",
    document_uris: (application?.document_uris as string[]) || [],
  }));

  const [attachedDocs, setAttachedDocs] = useState<UploadedDoc[]>(() =>
    ((application?.document_uris as string[]) || []).map((id, idx) => ({
      id,
      name: `Credential document ${idx + 1}`,
    })),
  );
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      submitInstructorApplication({
        data: {
          ...form,
          experience_years: Number(form.experience_years) || 0,
        },
      }),
    onSuccess: () => {
      toast.success("Application submitted for review.");
      queryClient.invalidateQueries({ queryKey: ["my-application"] });
      queryClient.invalidateQueries({ queryKey: ["instructor-applications"] });
    },
    onError: (error: Error) =>
      toast.error(error?.message || "Your application could not be submitted."),
  });

  const uploadDocument = async (file?: File) => {
    if (!file) return;
    if (form.document_uris.length >= MAX_DOCUMENTS) {
      toast.error(`You can attach up to ${MAX_DOCUMENTS} documents.`);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await apiUpload(file, "private");
      setForm((current) => ({
        ...current,
        document_uris: [...current.document_uris, uploaded.id].slice(
          0,
          MAX_DOCUMENTS,
        ),
      }));
      setAttachedDocs((current) =>
        [...current, { id: uploaded.id, name: file.name }].slice(
          0,
          MAX_DOCUMENTS,
        ),
      );
      toast.success(`Attached "${file.name}" privately.`);
    } catch {
      toast.error("The document could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const removeDocument = (idToRemove: string) => {
    setForm((current) => ({
      ...current,
      document_uris: current.document_uris.filter((id) => id !== idToRemove),
    }));
    setAttachedDocs((current) =>
      current.filter((doc) => doc.id !== idToRemove),
    );
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading || form.document_uris.length >= MAX_DOCUMENTS) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadDocument(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (bioCharsRemaining > 0) {
      toast.error(
        `Please write at least ${MIN_BIO_LENGTH} characters in your biography.`,
      );
      return;
    }
    if (!form.full_name.trim() || !form.expertise.trim()) {
      toast.error("Please fill in your full name and area of expertise.");
      return;
    }
    mutation.mutate();
  };

  const status = application?.status as string | undefined;
  const locked =
    data.isInstructor ||
    ["pending", "under_review", "approved"].includes(status ?? "");

  const bioLength = form.bio.trim().length;
  const bioCharsRemaining = Math.max(0, MIN_BIO_LENGTH - bioLength);
  const canSubmit =
    !mutation.isPending &&
    !uploading &&
    Boolean(form.full_name.trim()) &&
    Boolean(form.expertise.trim()) &&
    bioCharsRemaining === 0;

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
          eyebrow="Instructor"
          title={
            data.isInstructor
              ? "You are a verified instructor"
              : "Instructor application"
          }
          description={
            data.isInstructor
              ? "Your application was approved. Build and publish courses from your instructor workspace."
              : "Share your professional background and credentials."
          }
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              {application && <StatusBadge status={application.status} />}
              {data.isInstructor && (
                <Button
                  asChild
                  size="sm"
                  className="group rounded-md bg-brand-blue text-white glow-blue hover:bg-brand-blue-soft"
                >
                  <Link href="/instructor">
                    Open instructor workspace
                    <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              )}
            </div>
          }
        />
      </motion.div>

      {/* Reviewer Note Banner (Dark-mode compatible) */}
      {application?.review_note && (
        <motion.div
          variants={itemVariants}
          className="flex items-start gap-3 rounded-xl border border-brand-amber/35 bg-brand-amber/10 p-4 text-sm"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-brand-amber"
          />
          <div>
            <p className="font-semibold text-foreground">Reviewer feedback</p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              {application.review_note}
            </p>
          </div>
        </motion.div>
      )}

      {/* Status Timeline Banner when Locked / Submitted */}
      {locked && !data.isInstructor && (
        <motion.div
          variants={itemVariants}
          className="surface relative overflow-hidden p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.06)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_40%,#000_40%,transparent_100%)]"
          />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-lg">
              <h2 className="mt-2.5 font-heading text-lg font-bold tracking-tight">
                Your credentials are with the review team
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                We verify qualifications and supporting documents manually to maintain course quality. You will receive a notification once a decision is made.
              </p>
            </div>

            {/* 3-Step Visual Progress */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {[
                { label: "Submitted", done: true, active: status === "pending" },
                {
                  label: "In Review",
                  done: status === "under_review" || status === "approved",
                  active: status === "under_review",
                },
                {
                  label: "Verified",
                  done: status === "approved",
                  active: false,
                },
              ].map((step, index, arr) => (
                <div key={step.label} className="flex items-center gap-2 sm:gap-3">
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={
                        step.done
                          ? "flex size-8 items-center justify-center rounded-full bg-brand-blue text-white shadow-xs"
                          : "flex size-8 items-center justify-center rounded-full border border-border bg-background text-xs font-semibold text-muted-foreground"
                      }
                    >
                      {step.done ? (
                        <Check className="size-4" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        step.done || step.active
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {index < arr.length - 1 && (
                    <div
                      className={`mb-5 h-0.5 w-6 rounded-full sm:w-10 ${
                        step.done ? "bg-brand-blue" : "bg-border"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Main Application Form */}
      {!locked && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <motion.form
            variants={itemVariants}
            onSubmit={handleSubmit}
            className="surface overflow-hidden"
          >
            {/* Section 1: Personal & Domain Details */}
            <div className="border-b border-border/70 px-6 py-4">
              <h2 className="font-heading text-base font-bold tracking-tight">
                1. Personal &amp; teaching profile
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Basic contact details and the primary subject domain you plan to teach.
              </p>
            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="f-name" className="text-xs font-medium">
                  Full name <span className="text-brand-amber">*</span>
                </Label>
                <div className="relative mt-1.5">
                  <User
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="f-name"
                    required
                    placeholder="e.g. Jane Doe"
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                    className="pl-9 transition-colors focus-visible:border-brand-blue"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="f-phone" className="text-xs font-medium">
                  Phone number
                </Label>
                <div className="relative mt-1.5">
                  <Phone
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="f-phone"
                    type="tel"
                    placeholder="07xx xxx xxx"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="f-expertise" className="text-xs font-medium">
                  Area of expertise <span className="text-brand-amber">*</span>
                </Label>
                <div className="relative mt-1.5">
                  <Briefcase
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="f-expertise"
                    required
                    placeholder="e.g. Full-Stack Web Development"
                    value={form.expertise}
                    onChange={(e) =>
                      setForm({ ...form, expertise: e.target.value })
                    }
                    className="pl-9 transition-colors focus-visible:border-brand-blue"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="f-years" className="text-xs font-medium">
                  Years of experience
                </Label>
                <div className="relative mt-1.5">
                  <Award
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="f-years"
                    type="number"
                    min={0}
                    max={60}
                    value={form.experience_years}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        experience_years: Math.max(
                          0,
                          Number(e.target.value) || 0,
                        ),
                      })
                    }
                    className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="f-bio" className="text-xs font-medium">
                    Professional biography{" "}
                    <span className="text-brand-amber">*</span>
                  </Label>
                  <span
                    className={`text-[11px] font-medium tabular-nums ${
                      bioCharsRemaining === 0
                        ? "text-emerald-500"
                        : "text-muted-foreground"
                    }`}
                  >
                    {bioCharsRemaining === 0
                      ? `${bioLength} characters`
                      : `${bioCharsRemaining} more characters required`}
                  </span>
                </div>
                <Textarea
                  id="f-bio"
                  rows={5}
                  placeholder="Describe your industry background, teaching or mentorship experience, and the practical skills learners will gain from your courses..."
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="mt-1.5 resize-y transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Section 2: Credentials */}
            <div className="border-y border-border/70 bg-muted/15 px-6 py-4">
              <h2 className="font-heading text-base font-bold tracking-tight">
                2. Academic &amp; professional credentials
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Highlight degrees, diplomas, or industry certifications relevant to your subjects.
              </p>
            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="f-qual" className="text-xs font-medium">
                  Educational qualifications
                </Label>
                <Textarea
                  id="f-qual"
                  rows={3}
                  placeholder="e.g. BSc. Computer Science, Dedan Kimathi University"
                  value={form.qualifications}
                  onChange={(e) =>
                    setForm({ ...form, qualifications: e.target.value })
                  }
                  className="mt-1.5 transition-colors focus-visible:border-brand-blue"
                />
              </div>

              <div>
                <Label htmlFor="f-cert" className="text-xs font-medium">
                  Certifications
                </Label>
                <Textarea
                  id="f-cert"
                  rows={3}
                  placeholder="e.g. AWS Certified Solutions Architect, Cisco CCNA"
                  value={form.certifications}
                  onChange={(e) =>
                    setForm({ ...form, certifications: e.target.value })
                  }
                  className="mt-1.5 transition-colors focus-visible:border-brand-blue"
                />
              </div>

              {/* Drag-and-Drop Supporting Documents */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">
                    Supporting documents
                  </Label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {form.document_uris.length} / {MAX_DOCUMENTS} attached
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={[
                    "mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-all duration-200",
                    uploading || form.document_uris.length >= MAX_DOCUMENTS
                      ? "pointer-events-none opacity-60"
                      : isDragging
                        ? "border-brand-blue bg-brand-blue/10"
                        : "border-border bg-background/50 hover:border-primary/40 hover:bg-muted/30",
                  ].join(" ")}
                >
                  <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-2xs">
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin text-brand-blue" />
                    ) : (
                      <Upload className="size-4" />
                    )}
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-foreground">
                    {uploading
                      ? "Encrypting and uploading document…"
                      : "Click to upload or drag and drop"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    CV, degree transcripts, or certificates (PDF, PNG, JPG)
                  </p>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    disabled={
                      uploading || form.document_uris.length >= MAX_DOCUMENTS
                    }
                    className="hidden"
                    onChange={(event) => {
                      void uploadDocument(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>

                {/* Attached Document Pills */}
                <AnimatePresence initial={false}>
                  {attachedDocs.length > 0 && (
                    <motion.ul
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-3 space-y-2"
                    >
                      {attachedDocs.map((doc) => (
                        <motion.li
                          key={doc.id}
                          initial={{
                            opacity: 0,
                            y: prefersReducedMotion ? 0 : 6,
                          }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{
                            opacity: 0,
                            scale: prefersReducedMotion ? 1 : 0.96,
                          }}
                          transition={{ duration: 0.2 }}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-background/70 px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                            <FileCheck2 className="size-4 shrink-0 text-emerald-500" />
                            <span className="truncate">{doc.name}</span>
                            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                              Private
                            </span>
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${doc.name}`}
                            onClick={() => removeDocument(doc.id)}
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <X className="size-3.5" />
                          </button>
                        </motion.li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>

                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Lock className="size-3 shrink-0" />
                  Private.
                </p>
              </div>
            </div>

            {/* Submit Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-6 py-4">
              <p className="text-xs text-muted-foreground">
                By submitting, you confirm that your credentials are accurate.
              </p>
              <Button
                type="submit"
                disabled={!canSubmit}
                className="group rounded-md bg-brand-blue text-white glow-blue transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98] disabled:opacity-50"
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    Submit application
                    <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </>
                )}
              </Button>
            </div>
          </motion.form>

          {/* Right Sidebar: Checklist & Verification Info */}
          <motion.aside variants={itemVariants} className="space-y-4">
            <div className="surface p-5">
              <div className="flex items-center gap-2">
                <h3 className="font-heading text-sm font-bold tracking-tight">
                  Application checklist
                </h3>
              </div>

              <ul className="mt-4 space-y-2.5 text-xs">
                {[
                  {
                    label: "Full legal name provided",
                    done: Boolean(form.full_name.trim()),
                  },
                  {
                    label: "Primary area of expertise specified",
                    done: Boolean(form.expertise.trim()),
                  },
                  {
                    label: `Professional bio (${MIN_BIO_LENGTH}+ characters)`,
                    done: bioCharsRemaining === 0,
                  },
                  {
                    label: "Supporting credential attached (recommended)",
                    done: attachedDocs.length > 0,
                  },
                ].map((item) => (
                  <li key={item.label} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className={`mt-0.5 size-3.5 shrink-0 transition-colors ${
                        item.done
                          ? "text-emerald-500"
                          : "text-muted-foreground/40"
                      }`}
                    />
                    <span
                      className={
                        item.done
                          ? "font-medium text-foreground"
                          : "text-muted-foreground"
                      }
                    >
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

          </motion.aside>
        </div>
      )}
    </motion.div>
  );
}