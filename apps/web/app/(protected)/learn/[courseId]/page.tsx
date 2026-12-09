import CoursePlayer from "@/components/CoursePlayer";

export const Route = createFileRoute("/learn/$courseId/")({
  component: LearnIndexRoute,
});

function LearnIndexRoute() {
  const { courseId } = Route.useParams();
  return <CoursePlayer courseId={courseId} />;
}