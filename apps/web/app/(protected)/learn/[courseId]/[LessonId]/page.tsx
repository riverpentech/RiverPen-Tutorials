import CoursePlayer from "@/components/CoursePlayer";

export default async function LearnLessonPage({
  params,
}: {
  params: Promise<{ courseId: string; LessonId: string }>;
}) {
  const { courseId, LessonId } = await params;
  return <CoursePlayer courseId={courseId} lessonId={LessonId} />;
}