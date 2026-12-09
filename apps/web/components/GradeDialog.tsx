"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function GradeDialog({ open, onOpenChange, submission, onSave, saving }) {
    const [grade, setGrade] = useState(submission?.grade ?? "");
    const [feedback, setFeedback] = useState(submission?.feedback || "");

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-base">Grade submission</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="rounded-lg bg-secondary/60 p-3 text-sm">
                        <p className="font-semibold">{submission?.learner_name}</p>
                        <p className="text-xs text-muted-foreground">{submission?.assignment?.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Maximum marks: {submission?.assignment?.max_marks}</p>
                    </div>
                    <div>
                        <Label htmlFor="grade">Marks awarded</Label>
                        <Input
                            id="grade"
                            type="number"
                            min={0}
                            max={submission?.assignment?.max_marks || 100}
                            value={grade}
                            onChange={(event) => setGrade(event.target.value)}
                            className="mt-1.5"
                        />
                    </div>
                    <div>
                        <Label htmlFor="feedback">Feedback for the learner</Label>
                        <Textarea id="feedback" rows={5} value={feedback} onChange={(event) => setFeedback(event.target.value)} className="mt-1.5" />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        disabled={saving || grade === "" || Number(grade) < 0}
                        onClick={() => onSave({ grade: Number(grade), feedback })}
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Record grade"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}