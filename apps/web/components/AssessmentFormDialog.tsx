"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function AssessmentFormDialog({ open, onOpenChange, assessment, onSave, saving }) {
    const [form, setForm] = useState({
        title: assessment?.title || "",
        type: assessment?.type || "quiz",
        instructions: assessment?.instructions || "",
        time_limit_minutes: assessment?.time_limit_minutes || 0,
        max_attempts: assessment?.max_attempts || 1,
        pass_mark: assessment?.pass_mark ?? 50,
        randomize_questions: Boolean(assessment?.randomize_questions),
        randomize_options: Boolean(assessment?.randomize_options),
        show_results_immediately: assessment?.show_results_immediately !== false,
    });
    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-base">{assessment ? "Edit assessment" : "New assessment"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="a-title">Title</Label>
                        <Input id="a-title" value={form.title} onChange={(e) => set("title", e.target.value)} className="mt-1.5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label>Type</Label>
                            <Select value={form.type} onValueChange={(value) => set("type", value)}>
                                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="quiz">Quiz</SelectItem>
                                    <SelectItem value="exam">Exam</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="a-attempts">Attempts allowed</Label>
                            <Input id="a-attempts" type="number" min={1} max={10} value={form.max_attempts} onChange={(e) => set("max_attempts", e.target.value)} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="a-time">Time limit (minutes, 0 = none)</Label>
                            <Input id="a-time" type="number" min={0} value={form.time_limit_minutes} onChange={(e) => set("time_limit_minutes", e.target.value)} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="a-pass">Pass mark (%)</Label>
                            <Input id="a-pass" type="number" min={0} max={100} value={form.pass_mark} onChange={(e) => set("pass_mark", e.target.value)} className="mt-1.5" />
                        </div>
                    </div>
                    <div>
                        <Label htmlFor="a-instructions">Instructions</Label>
                        <Textarea id="a-instructions" rows={3} value={form.instructions} onChange={(e) => set("instructions", e.target.value)} className="mt-1.5" />
                    </div>
                    <div className="space-y-2 text-sm">
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={form.randomize_questions} onChange={(e) => set("randomize_questions", e.target.checked)} />
                            Shuffle question order
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={form.randomize_options} onChange={(e) => set("randomize_options", e.target.checked)} />
                            Shuffle answer options
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={form.show_results_immediately} onChange={(e) => set("show_results_immediately", e.target.checked)} />
                            Show results and explanations immediately
                        </label>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        disabled={saving || form.title.trim().length < 3}
                        onClick={() =>
                            onSave({
                                ...form,
                                time_limit_minutes: Number(form.time_limit_minutes) || 0,
                                max_attempts: Number(form.max_attempts) || 1,
                                pass_mark: Number(form.pass_mark) || 0,
                            })
                        }
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save assessment"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}