"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const toLocalInput = (iso) => {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
};

export default function AssignmentFormDialog({ open, onOpenChange, assignment, onSave, saving }) {
    const [form, setForm] = useState({
        title: assignment?.title || "",
        instructions: assignment?.instructions || "",
        max_marks: assignment?.max_marks || 100,
        due_date: toLocalInput(assignment?.due_date),
        allowed_file_types: assignment?.allowed_file_types || "pdf,doc,docx,png,jpg,zip",
        late_policy: assignment?.late_policy || "accept_with_note",
    });
    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-base">{assignment ? "Edit assignment" : "New assignment"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="as-title">Title</Label>
                        <Input id="as-title" value={form.title} onChange={(e) => set("title", e.target.value)} className="mt-1.5" />
                    </div>
                    <div>
                        <Label htmlFor="as-instructions">Instructions</Label>
                        <Textarea id="as-instructions" rows={5} value={form.instructions} onChange={(e) => set("instructions", e.target.value)} className="mt-1.5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label htmlFor="as-marks">Maximum marks</Label>
                            <Input id="as-marks" type="number" min={1} value={form.max_marks} onChange={(e) => set("max_marks", e.target.value)} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="as-due">Deadline</Label>
                            <Input id="as-due" type="datetime-local" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="as-types">Allowed file types</Label>
                            <Input id="as-types" value={form.allowed_file_types} onChange={(e) => set("allowed_file_types", e.target.value)} className="mt-1.5" />
                        </div>
                        <div>
                            <Label>Late submissions</Label>
                            <Select value={form.late_policy} onValueChange={(value) => set("late_policy", value)}>
                                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="accept">Accept</SelectItem>
                                    <SelectItem value="accept_with_note">Accept and flag as late</SelectItem>
                                    <SelectItem value="reject">Reject</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        disabled={saving || form.title.trim().length < 3}
                        onClick={() =>
                            onSave({
                                ...form,
                                max_marks: Number(form.max_marks) || 100,
                                due_date: form.due_date ? new Date(form.due_date).toISOString() : "",
                            })
                        }
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save assignment"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}