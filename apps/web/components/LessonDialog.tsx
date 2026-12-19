"use client";

import { useEffect, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/lib/notifications";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiUpload } from "@/lib/api-client";
import EducationalEditor from "@/components/editor/EducationalEditor";
import { listAssessmentsForCourse } from "@/files/assessment.functions";
import { listAssignmentsForCourse } from "@/files/assignment.functions";

const TYPES = [
    ["video", "Video"],
    ["text", "Rich text lesson"],
    ["code", "Code / technical lesson"],
    ["pdf", "PDF document"],
    ["audio", "Audio"],
    ["image", "Image"],
    ["link", "External link"],
    ["external", "External resource"],
    ["presentation", "Presentation"],
    ["quiz", "Quiz lesson"],
    ["assignment", "Assignment lesson"],
    ["interactive", "Interactive lesson"],
];

export default function LessonDialog({ open, onOpenChange, lesson, onSave, saving, courseId }) {
    const [form, setForm] = useState({
        title: lesson?.title || "",
        type: lesson?.type || "video",
        content: lesson?.content || "",
        media_url: lesson?.media_url ?? lesson?.mediaUrl ?? "",
        external_url: lesson?.external_url ?? lesson?.externalUrl ?? "",
        duration_minutes: lesson?.duration_minutes ?? lesson?.durationMinutes ?? 0,
        is_free_preview: Boolean(lesson?.is_free_preview ?? lesson?.isFreePreview),
        is_mandatory: (lesson?.is_mandatory ?? lesson?.isMandatory) !== false,
        ref_id: lesson?.ref_id ?? lesson?.refId ?? "",
    });
    const [uploading, setUploading] = useState(false);
    const [linkedOptions, setLinkedOptions] = useState<{
        type: string;
        items: { id: string; title: string }[];
    }>({ type: "", items: [] });

    const needsRef = form.type === "quiz" || form.type === "assignment";

    useEffect(() => {
        if (!open || !needsRef || !courseId) return;
        let cancelled = false;
        const load = form.type === "quiz" ? listAssessmentsForCourse : listAssignmentsForCourse;
        load({ courseId })
            .then((items) => {
                if (!cancelled) {
                    setLinkedOptions({
                        type: form.type,
                        items: (items ?? []).map((item) => ({
                            id: String(item.id),
                            title: String(item.title ?? "Untitled"),
                        })),
                    });
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [open, needsRef, form.type, courseId]);

    const refOptions =
        linkedOptions.type === form.type ? linkedOptions.items : [];

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const upload = async (file) => {
        if (!file) return;
        setUploading(true);
        try {
            const uploaded = await apiUpload(file, "private", {
                purpose: "material",
                courseId,
                lessonId: lesson?.id,
            });
            set("media_url", uploaded.id);
            toast.success("File uploaded to protected storage.");
        } catch {
            toast.error("The file could not be uploaded.");
        } finally {
            setUploading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-base">{lesson ? "Edit lesson" : "Add lesson"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="lesson-title">Lesson title</Label>
                        <Input id="lesson-title" value={form.title} onChange={(e) => set("title", e.target.value)} className="mt-1.5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label>Content type</Label>
                            <Select value={form.type} onValueChange={(value) => set("type", value)}>
                                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {TYPES.map(([value, label]) => (
                                        <SelectItem key={value} value={value}>{label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="lesson-duration">Duration (minutes)</Label>
                            <Input
                                id="lesson-duration"
                                type="number"
                                min={0}
                                value={form.duration_minutes}
                                onChange={(e) => set("duration_minutes", e.target.value)}
                                className="mt-1.5"
                            />
                        </div>
                    </div>

                    {(["video", "audio", "pdf", "image"] as const).includes(form.type) && (
                        <div>
                            <Label>Media file</Label>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                                    Upload file
                                    <input type="file" className="hidden" onChange={(event) => upload(event.target.files?.[0])} />
                                </label>
                                {form.media_url && !uploading && (
                                    <span className="text-xs text-muted-foreground">
                                        {/^https?:\/\//i.test(form.media_url) ? "External media attached" : "Protected file attached"}
                                    </span>
                                )}
                            </div>
                            <Input
                                value={form.media_url}
                                onChange={(e) => set("media_url", e.target.value)}
                                placeholder="Or paste a media URL"
                                className="mt-2 text-xs"
                            />
                        </div>
                    )}

                    {(["link", "external", "presentation"] as const).includes(form.type) && (
                        <div>
                            <Label htmlFor="lesson-link">Resource URL</Label>
                            <Input
                                id="lesson-link"
                                value={form.external_url}
                                onChange={(e) => set("external_url", e.target.value)}
                                placeholder="https://…"
                                className="mt-1.5"
                            />
                        </div>
                    )}

                    {needsRef && (
                        <div>
                            <Label>{form.type === "quiz" ? "Linked assessment" : "Linked assignment"}</Label>
                            <Select
                                value={form.ref_id || "none"}
                                onValueChange={(value) => set("ref_id", value === "none" ? "" : value)}
                            >
                                <SelectTrigger className="mt-1.5">
                                    <SelectValue placeholder="Select an assessment or assignment" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {refOptions.map((option) => (
                                        <SelectItem key={option.id} value={option.id}>{option.title}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                                {form.type === "quiz"
                                    ? "Students take this assessment inside the lesson."
                                    : "Students submit work against this assignment inside the lesson."}
                            </p>
                        </div>
                    )}

                    <div>
                        <Label>Lesson content</Label>
                        <div className="mt-1.5">
                            <EducationalEditor
                                content={form.content}
                                minHeight="280px"
                                onChange={(json) => set("content", json)}
                            />
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                            Format text, add callouts, equations, code, tables and images — no HTML needed.
                            {needsRef ? " Instructions above the linked activity are shown to students." : ""}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2 text-sm">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.is_free_preview}
                                onChange={(e) => set("is_free_preview", e.target.checked)}
                            />
                            Free preview (shown before enrolment)
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.is_mandatory}
                                onChange={(e) => set("is_mandatory", e.target.checked)}
                            />
                            Required for course completion
                        </label>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        disabled={saving || form.title.trim().length < 2}
                        onClick={() =>
                            onSave({ ...form, duration_minutes: Number(form.duration_minutes) || 0 })
                        }
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save lesson"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}