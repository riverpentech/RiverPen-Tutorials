import LoadingBlock from "@/components/shared/LoadingBlock";
import PageHeader from "@/components/shared/PageHeader";

export default function MyCoursesLoading() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learning" title="My courses" />
      <LoadingBlock label="Loading your courses" />
    </div>
  );
}
