import type { ReactNode } from "react";

type CourseSectionProps = {
  title: string;
  children: ReactNode;
};

export default function CourseSection({ title, children }: CourseSectionProps) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
