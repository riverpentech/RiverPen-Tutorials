"use client";

import { useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/lib/notifications";
import { submitAssignment } from "@/files/assignment.functions";
import { apiUpload, type UploadedFileResponse } from "@/lib/api-client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function SubmitAssignmentDialog({ assignment, trigger }) {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState(null);
    const [note, setNote] = useState("");
    const [uploading, setUploading] = useState(false);
    const submit = submitAssignment;
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: (payload) => submit({ data: payload }),
        onSuccess: () => {
            toast.success("Submission received.");
            queryClient.invalidateQueries({ queryKey: ["my-assignments"] });
            setOpen(false);
            setFile(null);
            setNote("");
        },
        onError: (error) => toast.error(error?.message || "Your submission could not be saved."),
    });

    const send = async () => {
        if (!file) {
            toast.error("Choose a file to submit.");
            return;
        }
        setUploading(true);
        try {
            const upload: Promise<UploadedFileResponse> = apiUpload(file, "private");
            toast.promise(upload, {
                loading: "Uploading your file…",
                success: "Uploaded — submitting your work…",
                error: "The file could not be uploaded. Check the size and try again.",
            });
            const uploaded = await upload;
            mutation.mutate({ assignmentId: assignment.id, file_uri: uploaded.id, file_name: uploaded.fileName, note });
        } catch {
            // toast.promise already surfaced the failure.
        } finally {
            setUploading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-base">Submit “{assignment.title}”</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">{assignment.instructions}</p>
                    <p className="text-xs text-muted-foreground">
                        Accepted types: {assignment.allowed_file_types || "any"} · stored privately
                    </p>
                    <input
                        type="file"
                        onChange={(event) => setFile(event.target.files?.[0] || null)}
                        className="block w-full rounded-lg border border-border bg-card px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground"
                    />
                    <Textarea rows={3} placeholder="Optional note for the instructor" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={send} disabled={uploading || mutation.isPending}>
                        {uploading || mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Upload className="mr-1 h-3.5 w-3.5" /> Submit work</>}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}