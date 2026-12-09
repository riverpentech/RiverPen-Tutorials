"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiUpload } from "@/lib/api-client";

const LANGUAGES = ["English", "Swahili", "French"];

export default function CourseDetailsForm({ initial, categories, onSubmit, submitting, submitLabel = "Save details" }) {
    const [form, setForm] = useState({
        title: initial?.title || "",
        short_description: initial?.short_description || "",
        description: initial?.description || "",
        category_id: initial?.category_id || "",
        category_name: initial?.category_name || "",
        subcategory: initial?.subcategory || "",
        difficulty: initial?.difficulty || "beginner",
        language: initial?.language || "English",
        objectives: (initial?.objectives || []).join("\n"),
        prerequisites: initial?.prerequisites || "",
        target_audience: initial?.target_audience || "",
        estimated_duration: initial?.estimated_duration || 0,
        price: initial?.price ?? 0,
        currency: initial?.currency || "KES",
        thumbnail_url: initial?.thumbnail_url || "",
    });
    const [uploading, setUploading] = useState(false);

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const uploadCover = async (file) => {
        if (!file) return;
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

    const submit = (event) => {
        event.preventDefault();
        if (form.title.trim().length < 6) {
            toast.error("Give the course a title of at least 6 characters.");
            return;
        }
        onSubmit({
            ...form,
            objectives: form.objectives.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 20),
            estimated_duration: Number(form.estimated_duration) || 0,
            price: Number(form.price) || 0,
        });
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            <div className="surface space-y-4 p-6">
                <h2 className="font-heading text-sm font-bold">Course details</h2>
                <div>
                    <Label htmlFor="title">Title</Label>
                    <Input id="title" value={form.title} onChange={(e) => set("title", e.target.value)} className="mt-1.5" />
                </div>
                <div>
                    <Label htmlFor="short">Short description</Label>
                    <Textarea
                        id="short"
                        rows={2}
                        value={form.short_description}
                        onChange={(e) => set("short_description", e.target.value)}
                        placeholder="One or two sentences shown on course cards."
                        className="mt-1.5"
                    />
                </div>
                <div>
                    <Label htmlFor="description">Full description</Label>
                    <Textarea
                        id="description"
                        rows={7}
                        value={form.description}
                        onChange={(e) => set("description", e.target.value)}
                        placeholder="What the course covers, how it is taught and what learners produce."
                        className="mt-1.5"
                    />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <Label>Category</Label>
                        <Select
                            value={form.category_id || "none"}
                            onValueChange={(value) => {
                                const match = categories.find((category) => category.id === value);
                                set("category_id", value === "none" ? "" : value);
                                set("category_name", match?.name || "");
                            }}
                        >
                            <SelectTrigger className="mt-1.5"><SelectValue placeholder="Choose" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">Uncategorised</SelectItem>
                                {categories.map((category) => (
                                    <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label>Level</Label>
                        <Select value={form.difficulty} onValueChange={(value) => set("difficulty", value)}>
                            <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="beginner">Beginner</SelectItem>
                                <SelectItem value="intermediate">Intermediate</SelectItem>
                                <SelectItem value="advanced">Advanced</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label>Language</Label>
                        <Select value={form.language} onValueChange={(value) => set("language", value)}>
                            <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {LANGUAGES.map((language) => (
                                    <SelectItem key={language} value={language}>{language}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <div>
                    <Label htmlFor="objectives">Learning objectives (one per line)</Label>
                    <Textarea
                        id="objectives"
                        rows={4}
                        value={form.objectives}
                        onChange={(e) => set("objectives", e.target.value)}
                        className="mt-1.5"
                    />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <Label htmlFor="prereq">Prerequisites</Label>
                        <Textarea id="prereq" rows={3} value={form.prerequisites} onChange={(e) => set("prerequisites", e.target.value)} className="mt-1.5" />
                    </div>
                    <div>
                        <Label htmlFor="audience">Target audience</Label>
                        <Textarea id="audience" rows={3} value={form.target_audience} onChange={(e) => set("target_audience", e.target.value)} className="mt-1.5" />
                    </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <Label htmlFor="price">Price (KES, 0 for free)</Label>
                        <Input
                            id="price"
                            type="number"
                            min={0}
                            value={form.price}
                            onChange={(e) => set("price", e.target.value)}
                            className="mt-1.5"
                        />
                    </div>
                    <div>
                        <Label htmlFor="duration">Estimated duration (minutes)</Label>
                        <Input
                            id="duration"
                            type="number"
                            min={0}
                            value={form.estimated_duration}
                            onChange={(e) => set("estimated_duration", e.target.value)}
                            className="mt-1.5"
                        />
                    </div>
                </div>
                <div>
                    <Label>Cover image</Label>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3">
                        {form.thumbnail_url && (
                            <img src={form.thumbnail_url} alt="" className="h-16 w-24 rounded-lg object-cover" />
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                            Upload image
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(event) => uploadCover(event.target.files?.[0])}
                            />
                        </label>
                        <span className="text-xs text-muted-foreground">Cover images are stored publicly so course cards can load them.</span>
                    </div>
                </div>
            </div>

            <div className="flex justify-end">
                <Button type="submit" disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
                </Button>
            </div>
        </form>
    );
}