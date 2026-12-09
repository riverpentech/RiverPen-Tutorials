import { useEffect, useState } from "react";
import { FileCheck2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { getMyInstructorApplication, submitInstructorApplication } from "@/modules/instructors/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function ApplyPage() {
    const { data, isLoading } = useServerQuery(getMyInstructorApplication, ["my-application"]);
    const [form, setForm] = useState({
        full_name: "",
        phone: "",
        expertise: "",
        bio: "",
        qualifications: "",
        certifications: "",
        experience_years: 0,
        photo_url: "",
        document_uris: [],
    });
    const [uploading, setUploading] = useState(false);
    const submit = (submitInstructorApplication);
    const queryClient = useQueryClient();

    useEffect(() => {
        if (!data?.actor) return;
        const application = data.application;
        setForm((current) => ({
            ...current,
            full_name: application?.full_name || data.actor.full_name || "",
            phone: application?.phone || data.actor.phone || "",
            expertise: application?.expertise || "",
            bio: application?.bio || data.actor.bio || "",
            qualifications: application?.qualifications || "",
            certifications: application?.certifications || "",
            experience_years: application?.experience_years || 0,
            photo_url: application?.photo_url || data.actor.avatarUrl || "",
            document_uris: application?.document_uris || [],
        }));
    }, [data?.actor?.id, data?.application?.id]);

    const mutation = useMutation({
        mutationFn: () => submit({ data: { ...form, experience_years: Number(form.experience_years) || 0 } }),
        onSuccess: () => {
            toast.success("Application submitted for review.");
            queryClient.invalidateQueries({ queryKey: ["my-application"] });
            queryClient.invalidateQueries({ queryKey: ["instructor-applications"] });
        },
        onError: (error) => toast.error(error?.message || "Your application could not be submitted."),
    });

    const uploadDocument = async (file) => {
        if (!file) return;
        setUploading(true);
        try {
            const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
            setForm((current) => ({ ...current, document_uris: [...current.document_uris, file_uri].slice(0, 6) }));
            toast.success("Document attached (stored privately).");
        } catch {
            toast.error("The document could not be uploaded.");
        } finally {
            setUploading(false);
        }
    };

    if (isLoading || !data) return <LoadingBlock label="Loading your application" />;

    const application = data.application;
    const locked = data.isInstructor || ["pending", "under_review", "approved"].includes(application?.status);

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow="Instructor"
                title={data.isInstructor ? "You are a verified instructor" : "Instructor application"}
                description={
                    data.isInstructor
                        ? "Your application was approved. Build your courses from the instructor workspace."
                        : "Provide your professional background and credentials. An administrator reviews every application."
                }
                actions={application && <StatusBadge status={application.status} />}
            />

            {application?.review_note && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Reviewer note: {application.review_note}
                </p>
            )}

            {locked && !data.isInstructor && (
                <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                    Your application is with the review team. You will be notified when a decision is made.
                </p>
            )}

            {!locked && (
                <div className="surface space-y-4 p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label htmlFor="f-name">Full name</Label>
                            <Input id="f-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="f-phone">Phone</Label>
                            <Input id="f-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="f-expertise">Area of expertise</Label>
                            <Input id="f-expertise" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="f-years">Years of experience</Label>
                            <Input id="f-years" type="number" min={0} value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} className="mt-1.5" />
                        </div>
                    </div>
                    <div>
                        <Label htmlFor="f-bio">Professional biography (at least 40 characters)</Label>
                        <Textarea id="f-bio" rows={5} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1.5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <Label htmlFor="f-qual">Educational qualifications</Label>
                            <Textarea id="f-qual" rows={3} value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} className="mt-1.5" />
                        </div>
                        <div>
                            <Label htmlFor="f-cert">Certifications</Label>
                            <Textarea id="f-cert" rows={3} value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} className="mt-1.5" />
                        </div>
                    </div>

                    <div>
                        <Label>Supporting documents</Label>
                        <div className="mt-1.5 space-y-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                                Attach document
                                <input type="file" className="hidden" onChange={(event) => uploadDocument(event.target.files?.[0])} />
                            </label>
                            <ul className="space-y-1">
                                {form.document_uris.map((uri) => (
                                    <li key={uri} className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" /> Document attached (private)
                                    </li>
                                ))}
                            </ul>
                            <p className="text-xs text-muted-foreground">
                                Documents are stored privately and are only visible to the review team.
                            </p>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                            {mutation.isPending ? "Submitting…" : "Submit application"}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}