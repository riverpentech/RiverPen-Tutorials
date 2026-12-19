"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionDuration, motionEaseOut } from "@/lib/motion";
import {
  BookOpen,
  Check,
  Clock,
  DollarSign,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "@/lib/notifications";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiUpload } from "@/lib/api-client";
import type { ApiRow } from "@/files/api-shapes";

const LANGUAGES = ["English", "Swahili", "French"];

type CategoryOption = {
  id: string;
  name: string;
};

type CourseDetailsFormProps = {
  initial?: ApiRow;
  categories?: CategoryOption[];
  onSubmit: (payload: ApiRow) => void;
  submitting?: boolean;
  disabled?: boolean;
  submitLabel?: string;
};

export default function CourseDetailsForm({
  initial,
  categories = [],
  onSubmit,
  submitting = false,
  disabled = false,
  submitLabel = "Save details",
}: CourseDetailsFormProps) {
  const prefersReducedMotion = useReducedMotion();

  const initialState = useMemo(() => {
    // The editor API returns camelCase; older callers pass snake_case.
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        const value = initial?.[key];
        if (value !== undefined && value !== null && value !== "") return value;
      }
      return "";
    };
    const categoryId = String(pick("category_id", "categoryId"));
    const prerequisites = pick("prerequisites");
    const rawFaqs = pick("faqs");
    let faqs: { question: string; answer: string }[] = [];
    if (Array.isArray(rawFaqs)) {
      faqs = rawFaqs
        .map((item) => ({
          question: String((item as ApiRow)?.question ?? ""),
          answer: String((item as ApiRow)?.answer ?? ""),
        }))
        .filter((item) => item.question.trim() && item.answer.trim());
    } else if (typeof rawFaqs === "string" && rawFaqs.trim()) {
      try {
        const parsed = JSON.parse(rawFaqs) as unknown;
        if (Array.isArray(parsed)) {
          faqs = parsed
            .map((item) => ({
              question: String((item as ApiRow)?.question ?? ""),
              answer: String((item as ApiRow)?.answer ?? ""),
            }))
            .filter((item) => item.question.trim() && item.answer.trim());
        }
      } catch {
        // Malformed stored FAQs start empty.
      }
    }
    return {
      title: initial?.title || "",
      short_description: String(pick("short_description", "shortDescription")),
      description: initial?.description || "",
      category_id: categoryId,
      category_name:
        initial?.category_name ||
        categories.find((category) => category.id === categoryId)?.name ||
        "",
      subcategory: initial?.subcategory || "",
      difficulty: initial?.difficulty || "beginner",
      language: initial?.language || "English",
      objectives: Array.isArray(initial?.objectives)
        ? (initial.objectives as string[])
        : [],
      prerequisites: Array.isArray(prerequisites)
        ? prerequisites.join("\n")
        : String(prerequisites),
      target_audience: String(pick("target_audience", "targetAudience")),
      estimated_duration: Number(pick("estimated_duration", "estimatedDuration")) || 0,
      price: Number(initial?.price ?? 0),
      currency: initial?.currency || "KES",
      thumbnail_url: String(pick("thumbnail_url", "thumbnailUrl")),
      faqs,
      grants_certificate: Boolean(
        initial?.grants_certificate ?? initial?.grantsCertificate ?? false,
      ),
    };
  }, [initial, categories]);

  const [form, setForm] = useState(initialState);
  const [newObjective, setNewObjective] = useState("");
  const [newFaq, setNewFaq] = useState({ question: "", answer: "" });
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialState);

  const addObjective = () => {
    const trimmed = newObjective.trim();
    if (!trimmed) return;
    if (form.objectives.length >= 20) {
      toast.error("Maximum of 20 learning objectives allowed.");
      return;
    }
    set("objectives", [...form.objectives, trimmed]);
    setNewObjective("");
  };

  const removeObjective = (index: number) => {
    set(
      "objectives",
      form.objectives.filter((_, i) => i !== index),
    );
  };

  const addFaq = () => {
    const question = newFaq.question.trim();
    const answer = newFaq.answer.trim();
    if (!question || !answer) return;
    if (form.faqs.length >= 30) {
      toast.error("Maximum of 30 frequently asked questions allowed.");
      return;
    }
    set("faqs", [...form.faqs, { question, answer }]);
    setNewFaq({ question: "", answer: "" });
  };

  const removeFaq = (index: number) => {
    set("faqs", form.faqs.filter((_, i) => i !== index));
  };

  const uploadCover = async (file?: File) => {
    if (!file || disabled) return;
    setUploading(true);
    try {
      const uploaded = await apiUpload(file, "public");
      set("thumbnail_url", uploaded.url);
      toast.success("Cover image uploaded.");
    } catch {
      toast.error("The image could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading || disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadCover(file);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    if (form.title.trim().length < 6) {
      toast.error("Give the course a title of at least 6 characters.");
      return;
    }
    onSubmit({
      ...form,
      title: form.title.trim(),
      objectives: form.objectives
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20),
      estimated_duration: Number(form.estimated_duration) || 0,
      price: Number(form.price) || 0,
      faqs: form.faqs
        .map((faq) => ({ question: faq.question.trim(), answer: faq.answer.trim() }))
        .filter((faq) => faq.question && faq.answer)
        .slice(0, 30),
      grants_certificate: form.grants_certificate,
    });
  };

  const formattedPrice =
    Number(form.price) > 0
      ? `${form.currency} ${Number(form.price).toLocaleString()}`
      : "Free";

  return (
    <form
      onSubmit={submit}
      className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]"
    >
      {/* Left Column: Structured Form Sections */}
      <div className="space-y-6">
        {/* Section 1: Core Identity */}
        <div className="surface overflow-hidden">
          <div className="border-b border-border/70 px-6 py-4">
            <h2 className="font-heading text-base font-bold tracking-tight">
              1. Course identity &amp; classification
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              The headline, summary, and taxonomy learners use to discover your course.
            </p>
          </div>

          <div className="space-y-5 p-6">
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="title" className="text-xs font-medium">
                  Course title <span className="text-brand-amber">*</span>
                </Label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {form.title.trim().length} / 6 min
                </span>
              </div>
              <Input
                id="title"
                disabled={disabled}
                placeholder="e.g. Modern Full-Stack Web Engineering with Next.js"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                className="mt-1.5 transition-colors focus-visible:border-brand-blue"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="short" className="text-xs font-medium">
                  Short summary
                </Label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {form.short_description.length}/180
                </span>
              </div>
              <Textarea
                id="short"
                rows={2}
                maxLength={180}
                disabled={disabled}
                value={form.short_description}
                onChange={(e) => set("short_description", e.target.value)}
                placeholder="One or two crisp sentences shown on catalog cards."
                className="mt-1.5 resize-none transition-colors focus-visible:border-brand-blue"
              />
            </div>

            <div>
              <Label htmlFor="description" className="text-xs font-medium">
                Full course description
              </Label>
              <Textarea
                id="description"
                rows={6}
                disabled={disabled}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="What the course covers, how concepts are taught, and what learners will build."
                className="mt-1.5 resize-y transition-colors focus-visible:border-brand-blue"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label className="text-xs font-medium">Category</Label>
                <Select
                  disabled={disabled}
                  value={form.category_id || "none"}
                  onValueChange={(value) => {
                    const match = categories.find((c) => c.id === value);
                    set("category_id", value === "none" ? "" : value);
                    set("category_name", match?.name || "");
                  }}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Uncategorised</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-medium">Difficulty level</Label>
                <Select
                  disabled={disabled}
                  value={form.difficulty}
                  onValueChange={(value) => set("difficulty", value)}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-medium">Language</Label>
                <Select
                  disabled={disabled}
                  value={form.language}
                  onValueChange={(value) => set("language", value)}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((language) => (
                      <SelectItem key={language} value={language}>
                        {language}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Learning Outcomes & Audience */}
        <div className="surface overflow-hidden">
          <div className="border-b border-border/70 px-6 py-4">
            <h2 className="font-heading text-base font-bold tracking-tight">
              2. Learning outcomes &amp; audience
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Set clear expectations on what students will achieve and who this course is built for.
            </p>
          </div>

          <div className="space-y-5 p-6">
            {/* Interactive Learning Objectives Builder */}
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="new-objective" className="text-xs font-medium">
                  Learning objectives
                </Label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {form.objectives.length} / 20 items
                </span>
              </div>

              <div className="mt-1.5 flex gap-2">
                <Input
                  id="new-objective"
                  disabled={disabled}
                  placeholder="e.g. Build and deploy a production REST API with authentication"
                  value={newObjective}
                  onChange={(e) => setNewObjective(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addObjective();
                    }
                  }}
                  className="transition-colors focus-visible:border-brand-blue"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled || !newObjective.trim()}
                  onClick={addObjective}
                  className="shrink-0 px-3"
                >
                  <Plus className="mr-1 size-3.5" /> Add
                </Button>
              </div>

              <AnimatePresence initial={false}>
                {form.objectives.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {form.objectives.map((item, idx) => (
                      <motion.li
                        key={`${idx}-${item}`}
                        initial={{
                          opacity: 0,
                          y: prefersReducedMotion ? 0 : 6,
                        }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{
                          opacity: 0,
                          scale: prefersReducedMotion ? 1 : 0.96,
                        }}
                        transition={{ duration: prefersReducedMotion ? 0 : motionDuration.fast, ease: motionEaseOut }}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-background/60 px-3 py-2 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-foreground">
                          <Check className="size-3.5 shrink-0 text-success" />
                          <span className="truncate">{item}</span>
                        </span>
                        {!disabled && (
                          <button
                            type="button"
                            onClick={() => removeObjective(idx)}
                            aria-label="Remove objective"
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </motion.li>
                    ))}
                  </ul>
                )}
              </AnimatePresence>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="prereq" className="text-xs font-medium">
                  Prerequisites
                </Label>
                <Textarea
                  id="prereq"
                  rows={3}
                  disabled={disabled}
                  placeholder="e.g. Basic familiarity with HTML, CSS, and JavaScript"
                  value={form.prerequisites}
                  onChange={(e) => set("prerequisites", e.target.value)}
                  className="mt-1.5 transition-colors focus-visible:border-brand-blue"
                />
              </div>

              <div>
                <Label htmlFor="audience" className="text-xs font-medium">
                  Target audience
                </Label>
                <Textarea
                  id="audience"
                  rows={3}
                  disabled={disabled}
                  placeholder="e.g. Junior developers transitioning into full-stack engineering"
                  value={form.target_audience}
                  onChange={(e) => set("target_audience", e.target.value)}
                  className="mt-1.5 transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            {/* Frequently asked questions */}
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">Frequently asked questions</Label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {form.faqs.length} / 30 items
                </span>
              </div>

              <div className="mt-1.5 space-y-2 rounded-lg border border-border/70 p-3">
                <Input
                  disabled={disabled}
                  placeholder="Question learners commonly ask"
                  value={newFaq.question}
                  onChange={(e) => setNewFaq((current) => ({ ...current, question: e.target.value }))}
                  className="transition-colors focus-visible:border-brand-blue"
                />
                <Textarea
                  rows={2}
                  disabled={disabled}
                  placeholder="Your answer"
                  value={newFaq.answer}
                  onChange={(e) => setNewFaq((current) => ({ ...current, answer: e.target.value }))}
                  className="resize-none transition-colors focus-visible:border-brand-blue"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled || !newFaq.question.trim() || !newFaq.answer.trim()}
                    onClick={addFaq}
                    className="px-3"
                  >
                    <Plus className="mr-1 size-3.5" /> Add question
                  </Button>
                </div>
              </div>

              {form.faqs.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {form.faqs.map((faq, index) => (
                    <li
                      key={`${index}-${faq.question}`}
                      className="rounded-lg border border-border/80 bg-background/60 px-3 py-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">{faq.question}</p>
                          <p className="mt-1 line-clamp-2 text-muted-foreground">{faq.answer}</p>
                        </div>
                        {!disabled && (
                          <button
                            type="button"
                            onClick={() => removeFaq(index)}
                            aria-label="Remove question"
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Pricing & Schedule */}
        <div className="surface overflow-hidden">
          <div className="border-b border-border/70 px-6 py-4">
            <h2 className="font-heading text-base font-bold tracking-tight">
              3. Pricing &amp; estimated pacing
            </h2>
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-2">
            <div>
              <Label htmlFor="price" className="text-xs font-medium">
                Price ({form.currency}, 0 for free)
              </Label>
              <div className="relative mt-1.5">
                <DollarSign
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="price"
                  type="number"
                  min={0}
                  disabled={disabled}
                  value={form.price}
                  onChange={(e) => set("price", Number(e.target.value) || 0)}
                  className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="duration" className="text-xs font-medium">
                Estimated duration (minutes)
              </Label>
              <div className="relative mt-1.5">
                <Clock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="duration"
                  type="number"
                  min={0}
                  disabled={disabled}
                  value={form.estimated_duration}
                  onChange={(e) =>
                    set("estimated_duration", Number(e.target.value) || 0)
                  }
                  className="pl-9 tabular-nums transition-colors focus-visible:border-brand-blue"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:col-span-2">
              <input
                id="grants-certificate"
                type="checkbox"
                disabled={disabled}
                checked={form.grants_certificate}
                onChange={(e) => set("grants_certificate", e.target.checked)}
                className="size-4 accent-primary"
              />
              <Label htmlFor="grants-certificate" className="text-xs font-medium">
                Award a certificate of completion
              </Label>
            </div>
          </div>

          {/* Sticky-style Save Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-6 py-4">
            <div className="min-h-5">
              <AnimatePresence mode="wait">
                {isDirty ? (
                  <motion.span
                    key="unsaved"
                    initial={{ opacity: 0, x: prefersReducedMotion ? 0 : -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-amber"
                  >
                    <span className="size-1.5 rounded-full bg-brand-amber" />
                    Unsaved changes
                  </motion.span>
                ) : (
                  <motion.span
                    key="saved"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <Check className="size-3.5 text-success" />
                    All details saved
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2.5">
              {isDirty && !disabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setForm(initialState)}
                  disabled={submitting}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Discard
                </Button>
              )}

              <Button
                type="submit"
                size="sm"
                disabled={disabled || submitting || !isDirty}
                className="rounded-md bg-brand-blue text-primary-foreground glow-blue transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Saving…
                  </>
                ) : (
                  submitLabel
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Cover Upload & Live Catalog Card Preview */}
      <aside className="space-y-4 lg:sticky lg:top-6">
        {/* Cover Image Upload Dropzone */}
        <div className="surface p-5">
          <div className="flex items-center justify-between">
            <Label className="font-heading text-sm font-bold tracking-tight">
              Course cover image
            </Label>
            {form.thumbnail_url && !disabled && (
              <button
                type="button"
                onClick={() => set("thumbnail_url", "")}
                className="text-[11px] font-medium text-muted-foreground hover:text-destructive"
              >
                Remove
              </button>
            )}
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={[
              "group relative mt-3 flex aspect-video w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed text-center transition-all duration-200",
              disabled
                ? "pointer-events-none opacity-60"
                : isDragging
                  ? "border-brand-blue bg-brand-blue/10"
                  : "border-border bg-background/60 hover:border-primary/40 hover:bg-muted/30",
            ].join(" ")}
          >
            {form.thumbnail_url ? (
              <>
                <Image
                  src={form.thumbnail_url}
                  alt="Course cover"
                  width={1200}
                  height={675}
                  unoptimized
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-background/90 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
                    <Upload className="size-3.5" /> Replace cover
                  </span>
                </div>
              </>
            ) : (
              <div className="p-4">
                <div className="mx-auto flex size-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                  {uploading ? (
                    <Loader2 className="size-4 animate-spin text-brand-blue" />
                  ) : (
                    <ImagePlus className="size-4" />
                  )}
                </div>
                <p className="mt-2 text-xs font-semibold text-foreground">
                  {uploading ? "Uploading image…" : "Click or drag cover image"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Recommended 16:9 (1280×720px)
                </p>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              disabled={disabled || uploading}
              className="hidden"
              onChange={(event) => {
                void uploadCover(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        </div>

        {/* Live Catalog Card Preview */}
        <div className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/70 px-5 py-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Sparkles className="size-3 text-brand-amber" />
              Catalog card preview
            </span>
          </div>

          <div className="p-5">
            <div className="overflow-hidden rounded-xl border border-border/80 bg-background/70">
              <div className="relative aspect-video w-full bg-muted/50">
                {form.thumbnail_url ? (
                  <Image
                    src={form.thumbnail_url}
                    alt=""
                    width={640}
                    height={360}
                    unoptimized
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground/40">
                    <BookOpen className="size-8" />
                  </div>
                )}
                <span className="absolute left-2.5 top-2.5 rounded-full border border-border/70 bg-background/85 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-foreground backdrop-blur-xs">
                  {form.difficulty}
                </span>
              </div>

              <div className="p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-brand-blue-soft">
                  <Tag className="size-3" />
                  <span>{form.category_name || "Uncategorised"}</span>
                </div>
                <p className="mt-1 line-clamp-2 font-heading text-sm font-bold leading-snug text-foreground">
                  {form.title.trim() || "Untitled Course"}
                </p>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {form.short_description.trim() ||
                    "Your short summary will appear here on course discovery cards."}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Layers className="size-3.5" />
                    {form.language}
                  </span>
                  <span className="font-heading font-bold tabular-nums text-foreground">
                    {formattedPrice}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
