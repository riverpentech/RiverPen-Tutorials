import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EducationalRenderer from "@/components/learning/EducationalRenderer";
import { lessonContentToDoc } from "@/lib/lesson-content";
import { serverApiRequest } from "@/lib/server-api";
import { FreePreviewLessonSchema } from "@riverpen/contracts";

export default function CoursePreviewPage({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  return (
    <Suspense fallback={<div className="page-shell py-12"><LoadingBlock label="Loading preview lesson" /></div>}>
      <PreviewContent params={params} />
    </Suspense>
  );
}

async function PreviewContent({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const response = await serverApiRequest(
    `catalog/courses/${encodeURIComponent(slug)}/lessons/${encodeURIComponent(lessonId)}/preview`,
  );
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Could not load preview (${response.status}).`);
  const lesson = FreePreviewLessonSchema.parse(await response.json());
  const mediaUrl = lesson.mediaUrl
    ? /^https?:\/\//i.test(lesson.mediaUrl)
      ? lesson.mediaUrl
      : `/api/backend/files/preview/${encodeURIComponent(lesson.mediaUrl)}`
    : null;
  const externalUrl = lesson.externalUrl && /^https?:\/\//i.test(lesson.externalUrl)
    ? lesson.externalUrl
    : null;

  return (
    <main className="page-shell space-y-6 px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <Link href={`/courses/${encodeURIComponent(slug)}`} className="text-sm font-medium text-primary hover:underline">
        Back to course
      </Link>
      <header className="space-y-2">
        <p className="eyebrow">Free lesson preview · {lesson.sectionTitle}</p>
        <h1 className="text-3xl font-bold tracking-tight">{lesson.title}</h1>
        {lesson.durationMinutes ? <p className="text-sm text-muted-foreground">{lesson.durationMinutes} minutes</p> : null}
      </header>
      <section className="surface space-y-5 p-4 sm:p-6" aria-label="Lesson preview">
        {lesson.type === "video" && mediaUrl && <video src={mediaUrl} controls playsInline className="aspect-video w-full rounded-lg bg-black" />}
        {lesson.type === "audio" && mediaUrl && <audio src={mediaUrl} controls className="w-full" />}
        {lesson.type === "image" && mediaUrl && <Image src={mediaUrl} alt={lesson.title} width={1280} height={720} unoptimized className="max-h-[70vh] w-full rounded-lg object-contain" />}
        {lesson.type === "pdf" && mediaUrl && <a href={mediaUrl} target="_blank" rel="noreferrer" className="font-medium text-primary underline">Open preview document</a>}
        {(lesson.type === "link" || lesson.type === "presentation") && externalUrl && (
          <a href={externalUrl} target="_blank" rel="noreferrer" className="font-medium text-primary underline">Open lesson resource</a>
        )}
        {(() => {
          const doc = lessonContentToDoc(lesson.content);
          return doc ? <EducationalRenderer doc={doc} /> : null;
        })()}
        {!lesson.content && !mediaUrl && !externalUrl && <p className="text-sm text-muted-foreground">This lesson does not have preview content yet.</p>}
      </section>
    </main>
  );
}
