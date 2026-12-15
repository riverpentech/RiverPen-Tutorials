import { notFound, redirect } from "next/navigation";
import CourseEditorShell from "@/components/CourseEditorShell";
import StatusBadge from "@/components/shared/StatusBadge";
import ProgressBar from "@/components/shared/ProgressBar";
import { formatDate } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";
import { toCourseLearnerView } from "@/files/instructor.functions";
import { serverApiJson } from "@/lib/server-api";

export default async function LearnersPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const [courseResult, learnerResult] = await Promise.all([
    serverApiJson<ApiRow>(`instructor/courses/${encodeURIComponent(courseId)}/editor`),
    serverApiJson<ApiRow[]>(`instructors/courses/${encodeURIComponent(courseId)}/learners`),
  ]);
  if (courseResult.status === 401 || learnerResult.status === 401) redirect(`/signin?next=${encodeURIComponent(`/instructor/courses/${courseId}/learners`)}`);
  if (courseResult.status === 404) notFound();
  if (!courseResult.data || courseResult.status !== 200 || !learnerResult.data || learnerResult.status !== 200) {
    throw new Error("Could not load course learners.");
  }
  const learners = learnerResult.data.map(toCourseLearnerView);

  return (
    <CourseEditorShell course={courseResult.data.course} active="learners">
      {!learners.length ? <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No learners have enrolled yet. Published, free courses accept enrolments immediately.</p> : (
        <div className="overflow-x-auto rounded-xl border border-border/80"><table className="w-full text-sm"><thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Learner</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Enrolled</th><th className="px-4 py-3">Last activity</th></tr></thead><tbody className="divide-y divide-border/70 bg-card">
          {learners.map((learner: ApiRow) => <tr key={learner.id}><td className="px-4 py-3"><p className="font-medium">{learner.learner_name || "Learner"}</p><p className="text-xs text-muted-foreground">{learner.learner_email}</p></td><td className="px-4 py-3"><StatusBadge status={learner.status} /></td><td className="px-4 py-3"><div className="flex items-center gap-2"><ProgressBar value={learner.progress_percent} className="w-24" /><span className="text-xs text-muted-foreground">{Math.round(learner.progress_percent)}%</span></div></td><td className="px-4 py-3 text-muted-foreground">{formatDate(learner.enrolled_at)}</td><td className="px-4 py-3 text-muted-foreground">{formatDate(learner.lastActivityAt ?? learner.last_activity_at)}</td></tr>)}
        </tbody></table></div>
      )}
    </CourseEditorShell>
  );
}
