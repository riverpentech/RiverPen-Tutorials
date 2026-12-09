"use client";

import { useServerQuery, useMutation, useQueryClient } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { getMyInstructorApplication, updateMyProfile } from "@/files/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { ApiRow } from "@/files/api-shapes";

export default function InstructorProfileSettings() {
  const { data, isLoading } = useServerQuery(getMyInstructorApplication, ["my-application"]);
  if (isLoading || !data) return <LoadingBlock label="Loading your teaching profile" />;
  return <InstructorProfileForm key={data.actor?.id ?? "profile"} data={data} />;
}

function InstructorProfileForm({ data }: { data: ApiRow }) {
  const [form, setForm] = useState(() => ({
    full_name: data.actor?.full_name || "",
    headline: data.actor?.headline || "",
    bio: data.actor?.bio || "",
    phone: data.actor?.phone || "",
  }));
  const save = (updateMyProfile);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => save({ data: form }),
    onSuccess: () => {
      toast.success("Teaching profile updated.");
      queryClient.invalidateQueries({ queryKey: ["my-application"] });
    },
    onError: (error) => toast.error(error?.message || "Your profile could not be saved."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="Teaching profile"
        description="This is what learners see on your public instructor profile."
      />

      {!data.isInstructor && (
        <div className="surface flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold">Instructor verification</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.application
                ? `Your application is ${data.application.status.replace("_", " ")}.`
                : "You have not applied to teach yet."}
            </p>
            {data.application?.review_note && (
              <p className="mt-2 rounded-lg bg-secondary/60 p-3 text-sm text-muted-foreground">
                Reviewer note: {data.application.review_note}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {data.application && <StatusBadge status={data.application.status} />}
            <Button asChild size="sm">
              <Link href="/instructor/apply">{data.application ? "Review application" : "Apply to teach"}</Link>
            </Button>
          </div>
        </div>
      )}

      {data.application && (
        <div className="surface grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Expertise</p>
            <p className="mt-1 text-sm">{data.application.expertise}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Experience</p>
            <p className="mt-1 text-sm">{data.application.experience_years || 0} years</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Submitted</p>
            <p className="mt-1 text-sm">{formatDate(data.application.submitted_at)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Supporting documents</p>
            <p className="mt-1 text-sm">{data.application.document_uris?.length || 0} uploaded (private)</p>
          </div>
        </div>
      )}

      <div className="surface p-6">
        <h2 className="font-heading text-sm font-bold">Profile details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="p-name">Full name</Label>
            <Input id="p-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="p-headline">Headline</Label>
            <Input id="p-headline" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="p-phone">Phone</Label>
            <Input id="p-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="p-bio">Biography</Label>
            <Textarea id="p-bio" rows={5} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1.5" />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </div>
    </div>
  );
}