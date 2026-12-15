import CoursePlayer from "@/components/CoursePlayer";

export default async function LearnLessonPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;
  return <CoursePlayer courseId={courseId} lessonId={lessonId} />;
}
