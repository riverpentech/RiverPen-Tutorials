import CoursePlayer from "@/components/CoursePlayer";

export default async function LearnPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CoursePlayer courseId={courseId} lessonId={undefined} />;
}