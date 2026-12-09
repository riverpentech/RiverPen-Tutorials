import CoursePlayer from "@/components/CoursePlayer";

export const Route = createFileRoute("/learn/$courseId/$lessonId")({
    component: LessonRoute,
});

function LessonRoute() {
    const { courseId, lessonId } = Route.useParams();
    return <CoursePlayer courseId={courseId} lessonId={lessonId} />;
}