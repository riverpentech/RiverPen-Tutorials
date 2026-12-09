"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TYPES = [
    ["single_choice", "Multiple choice (one answer)"],
    ["multiple_select", "Multiple select"],
    ["true_false", "True / false"],
    ["short_answer", "Short answer"],
    ["fill_blank", "Fill in the blank"],
];

export default function QuestionDialog({ open, onOpenChange, question, onSave, saving }) {
    const [form, setForm] = useState({
        question_text: question?.question_text || "",
        type: question?.type || "single_choice",
        options: (question?.options || []).join("\n"),
        correct_answers: (question?.correct_answers || []).join(", "),
        marks: question?.marks || 1,
        explanation: question?.explanation || "",
    });

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const save = () => {
        const options = form.type === "true_false" ? ["True", "False"] : form.options.split("\n").map((line) => line.trim()).filter(Boolean);
        const correct = form.correct_answers.split(",").map((value) => value.trim()).filter(Boolean);
        onSave({
            ...form,
            options,
            correct_answers: correct,
            marks: Number(form.marks) || 1,
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-base">{question ? "Edit question" : "Add question"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="q-text">Question</Label>
                        <Textarea id="q-text" rows={3} value={form.question_text} onChange={(e) => set("question_text", e.target.value)} className="mt-1.5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label>Type</Label>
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
                            <Label htmlFor="q-marks">Marks</Label>
                            <Input id="q-marks" type="number" min={1} value={form.marks} onChange={(e) => set("marks", e.target.value)} className="mt-1.5" />
                        </div>
                    </div>

                    {["single_choice", "multiple_select"].includes(form.type) && (
                        <div>
                            <Label htmlFor="q-options">Answer options (one per line)</Label>
                            <Textarea id="q-options" rows={4} value={form.options} onChange={(e) => set("options", e.target.value)} className="mt-1.5" />
                        </div>
                    )}

                    <div>
                        <Label htmlFor="q-correct">
                            {form.type === "multiple_select" ? "Correct answers (comma separated)" : "Correct answer"}
                        </Label>
                        <Input
                            id="q-correct"
                            value={form.correct_answers}
                            onChange={(e) => set("correct_answers", e.target.value)}
                            placeholder={form.type === "true_false" ? "True or False" : "Must match the option text exactly"}
                            className="mt-1.5"
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                            Answer keys are stored server-side and never sent to learners before submission.
                        </p>
                    </div>

                    <div>
                        <Label htmlFor="q-explanation">Explanation (shown after marking)</Label>
                        <Textarea id="q-explanation" rows={2} value={form.explanation} onChange={(e) => set("explanation", e.target.value)} className="mt-1.5" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={save} disabled={saving || form.question_text.trim().length < 3 || !form.correct_answers.trim()}>
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save question"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}