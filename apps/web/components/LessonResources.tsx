import { useState } from "react";
import { Download, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function LessonResources({ resources }) {
    const [busyId, setBusyId] = useState(null);

    if (!resources?.length) return null;

    const open = async (resource) => {
        setBusyId(resource.id);
        try {
            const { signed_url } = await integrations.Core.CreateFileSignedUrl({
                file_uri: resource.file_uri,
                expires_in: 600,
            });
            window.open(signed_url, "_blank", "noopener,noreferrer");
        } catch {
            toast.error("That file could not be opened. It may have been removed.");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="surface p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" /> Lesson resources
            </p>
            <ul className="mt-3 space-y-2">
                {resources.map((resource) => (
                    <li key={resource.id} className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm">{resource.file_name || resource.title}</span>
                        {resource.downloadable && (
                            <Button size="sm" variant="outline" onClick={() => open(resource)} disabled={busyId === resource.id}>
                                {busyId === resource.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <>
                                        <Download className="mr-1 h-3.5 w-3.5" /> Download
                                    </>
                                )}
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}