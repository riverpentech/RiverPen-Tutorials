import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/shared/PageHeader";
import {
  AnimatedProgress,
  DashboardItem,
  DashboardStagger,
} from "@/components/dashboard/DashboardMotion";
import { Button } from "@/components/ui/button";
import { formatDate, formatPrice } from "@/lib/format";
import { serverApiRequest } from "@/lib/server-api";
import { getCurrentUser } from "@/lib/server-auth";

type DashboardLink = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

type DashboardCourse = {
  id: string;
  title: string;
  slug: string;
  description?: string;
  price?: number;
  currency?: string;
  status?: string;
  progressPercent?: number;
  lessonsCompleted?: number;
  totalLessons?: number;
  enrolmentCount?: number;
  assignments?: Array<{
    id: string;
    title: string;
    dueAt: string | null;
  }>;
};

type DashboardResponse = {
  stats: {
    activeCourses?: number;
    completedCourses?: number;
    pendingPayments?: number;
    lessonsCompleted?: number;
    publishedCourses?: number;
    totalEnrolments?: number;
  };
  courses: DashboardCourse[];
  assessmentResults: Array<{
    id: string;
    percentage: number;
    passed: boolean;
    submittedAt: string | null;
    assessment: { id: string; title: string } | null;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    link: string | null;
    read: boolean;
    createdAt: string;
  }>;
};

const studentLinks: DashboardLink[] = [
  {
    title: "My courses",
    description: "Open your course library and continue learning.",
    href: "/my-courses",
    icon: BookOpen,
  },
  {
    title: "Assignments",
    description: "Review coursework and upcoming due dates.",
    href: "/assignments",
    icon: ClipboardCheck,
  },
  {
    title: "Assessment results",
    description: "Check your results and learning feedback.",
    href: "/results",
    icon: GraduationCap,
  },
];

const staffLinks: DashboardLink[] = [
  {
    title: "Manage courses",
    description: "Create and maintain your course catalogue.",
    href: "/instructor/courses",
    icon: BookOpen,
  },
  {
    title: "Assignments",
    description: "Review coursework across your courses.",
    href: "/assignments",
    icon: ClipboardCheck,
  },
  {
    title: "Notifications",
    description: "See recent activity and account updates.",
    href: "/notifications",
    icon: CalendarDays,
  },
];

async function loadDashboard(): Promise<{
  data: DashboardResponse | null;
  status: number | null;
}> {
  const response = await serverApiRequest("learning/dashboard");
  if (!response.ok) {
    return { data: null, status: response.status };
  }
  return {
    data: (await response.json()) as DashboardResponse,
    status: null,
  };
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/signin?next=%2Fdashboard");
  }

  const { data: dashboard, status } = await loadDashboard();
  if (status === 401) {
    redirect("/signin?next=%2Fdashboard");
  }

  const displayName = user.fullName.trim() || user.email;
  const firstName = displayName.split(/\s+/)[0] || "there";
  const isStudent = user.role === "STUDENT";
  const primaryHref =
    user.role === "ADMIN"
      ? "/admin"
      : user.role === "INSTRUCTOR"
        ? "/instructor/courses"
        : "/courses";
  const primaryAction =
    user.role === "ADMIN"
      ? "Open administration"
      : user.role === "INSTRUCTOR"
        ? "Manage courses"
        : "Browse courses";
  const links = isStudent ? studentLinks : staffLinks;

  const stats: Array<{
    label: string;
    value: number | string;
    icon: LucideIcon;
    accent?: boolean;
  }> = isStudent
    ? [
        {
          label: "Active courses",
          value: dashboard ? (dashboard.stats.activeCourses ?? 0) : "—",
          icon: BookOpen,
        },
        {
          label: "Courses completed",
          value: dashboard ? (dashboard.stats.completedCourses ?? 0) : "—",
          icon: Award,
        },
        {
          label: "Pending payments",
          value: dashboard ? (dashboard.stats.pendingPayments ?? 0) : "—",
          icon: Clock,
          accent: (dashboard?.stats.pendingPayments ?? 0) > 0,
        },
        {
          label: "Lessons completed",
          value: dashboard ? (dashboard.stats.lessonsCompleted ?? 0) : "—",
          icon: CheckCircle2,
        },
      ]
    : [
        {
          label: "Published courses",
          value: dashboard ? (dashboard.stats.publishedCourses ?? 0) : "—",
          icon: Layers,
        },
        {
          label: "Total enrolments",
          value: dashboard ? (dashboard.stats.totalEnrolments ?? 0) : "—",
          icon: Users,
        },
        {
          label: "Pending payments",
          value: dashboard ? (dashboard.stats.pendingPayments ?? 0) : "—",
          icon: Clock,
          accent: (dashboard?.stats.pendingPayments ?? 0) > 0,
        },
      ];

  const assignments =
    dashboard?.courses.flatMap((course) =>
      (course.assignments ?? []).map((assignment) => ({
        ...assignment,
        courseTitle: course.title,
      })),
    ) ?? [];

  return (
    <DashboardStagger className="space-y-8">
      <DashboardItem>
        <PageHeader
          title="Dashboard"
          description="Your learning space, quick shortcuts, and recent course activity."
          actions={
            <Button
              asChild
              size="sm"
              className="cursor-none hover:scale-95 group rounded-md bg-brand-blue text-white glow-blue transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98]"
            >
              <Link href={primaryHref}>
                {primaryAction}

              </Link>
            </Button>
          }
        />
      </DashboardItem>

      <DashboardItem>
        <section
          aria-label="Dashboard summary"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {stats.map(({ label, value, icon: StatIcon, accent }) => (
            <div
              key={label}
              className="surface group relative overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <span
                  className={
                    accent
                      ? "flex size-8 items-center justify-center rounded-lg bg-brand-amber/15 text-brand-amber"
                      : "flex size-8 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground transition-colors duration-200 group-hover:bg-primary/10 group-hover:text-primary"
                  }
                >
                  <StatIcon className="size-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 font-heading text-3xl font-bold tabular-nums tracking-tight">
                {value}
              </p>
            </div>
          ))}
        </section>
      </DashboardItem>

      <DashboardItem>
        <section
          aria-labelledby="dashboard-start-heading"
          className="surface relative overflow-hidden p-6 sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-brand-blue/10 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2
                id="dashboard-start-heading"
                className="font-heading text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {isStudent ? "Make your next step count." : "Keep learning moving."}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {isStudent
                  ? "Continue a course, catch up on coursework, or explore a new subject."
                  : "Review course activity, support learners, and keep your content up to date."}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <Button
                asChild
                className="cursor-none hover:scale-95 group rounded-md bg-brand-blue text-white glow-blue transition-all duration-200 hover:bg-brand-blue-soft active:scale-[0.98]"
              >
                <Link href={primaryHref}>
                  {primaryAction}
                </Link>
              </Button>
              {isStudent && (
                <Button
                  asChild
                  variant="outline"
                  className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]"
                >
                  <Link href="/my-courses">View my courses</Link>
                </Button>
              )}
            </div>
          </div>

          <div className="relative mt-7 grid gap-3 border-t border-border/70 pt-6 sm:grid-cols-3">
            {links.map((item) => {
              const LinkIcon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-start gap-3.5 rounded-lg border border-transparent bg-background/60 p-3.5 transition-all duration-200 hover:border-border hover:bg-background"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card text-muted-foreground transition-colors duration-200 group-hover:border-primary/30 group-hover:text-primary">
                    <LinkIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1 text-sm font-semibold text-foreground">
                      {item.title}
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                      />
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </DashboardItem>

      <DashboardItem>
        <section aria-labelledby="dashboard-courses-heading">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2
                id="dashboard-courses-heading"
                className="font-heading text-lg font-bold"
              >
                {isStudent ? "Your courses" : "Courses"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isStudent
                  ? "Pick up where you left off."
                  : "Recent courses and learner enrolments."}
              </p>
            </div>
            {Boolean(dashboard?.courses.length) && (
              <Link
                href={isStudent ? "/my-courses" : "/instructor/courses"}
                className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                View all
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>

          {status !== null ? (
            <EmptyState
              variant="error"
              title="Course activity could not be loaded"
              description="The learning service is temporarily unavailable. Please try again shortly."
            />
          ) : !dashboard?.courses.length ? (
            <EmptyState
              icon={BookOpen}
              title={isStudent ? "No course activity yet" : "No courses to show"}
              description={
                isStudent
                  ? "Browse the catalogue and enrol in a course to track your lessons and progress here."
                  : "Courses you create and manage will appear here once published."
              }
              action={
                <Button
                  asChild
                  variant="outline"
                  className="group rounded-md transition-all duration-200 hover:border-primary/40"
                >
                  <Link href={isStudent ? "/courses" : "/instructor/courses"}>
                    {isStudent ? "Explore the catalogue" : "Manage courses"}
                    <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {dashboard.courses.map((course) => {
                const progress = Math.max(
                  0,
                  Math.min(100, course.progressPercent ?? 0),
                );
                const isPending = course.status === "PENDING_PAYMENT";

                return (
                  <article
                    key={course.id}
                    className="surface group flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-semibold transition-colors group-hover:text-brand-blue-soft">
                          {course.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {course.description ?? course.status ?? "Course"}
                        </p>
                      </div>
                      {!isStudent && (
                        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium capitalize text-primary">
                          {course.status?.toLowerCase() ?? "draft"}
                        </span>
                      )}
                    </div>

                    {isStudent ? (
                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {course.lessonsCompleted ?? 0} of{" "}
                            {course.totalLessons ?? 0} required lessons
                          </span>
                          <span className="font-medium tabular-nums text-foreground">
                            {progress}%
                          </span>
                        </div>
                        <AnimatedProgress value={progress} />
                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
                          <span
                            className={
                              isPending
                                ? "inline-flex items-center rounded-full bg-brand-amber/15 px-2.5 py-0.5 text-xs font-medium text-brand-amber"
                                : "text-xs font-medium capitalize text-muted-foreground"
                            }
                          >
                            {isPending
                              ? formatPrice(
                                  course.price,
                                  course.currency ?? "KES",
                                )
                              : (course.status ?? "Enrolled")
                                  .toLowerCase()
                                  .replace(/_/g, " ")}
                          </span>
                          <Button
                            asChild
                            size="sm"
                            variant={isPending ? "default" : "outline"}
                            className={
                              isPending
                                ? "group/btn rounded-md bg-brand-blue text-white hover:bg-brand-blue-soft"
                                : "group/btn rounded-md transition-colors duration-200"
                            }
                          >
                            <Link href={`/courses/${course.slug}`}>
                              {isPending ? "Complete enrolment" : "Continue"}
                              <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                        <span className="text-sm text-muted-foreground">
                          {course.enrolmentCount ?? 0}{" "}
                          {(course.enrolmentCount ?? 0) === 1
                            ? "learner"
                            : "learners"}
                        </span>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="group/btn rounded-md transition-colors duration-200"
                        >
                          <Link href={`/instructor/courses/${course.id}`}>
                            Manage course
                            <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                          </Link>
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </DashboardItem>

      <DashboardItem>
        <section aria-labelledby="dashboard-notifications-heading">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2
              id="dashboard-notifications-heading"
              className="font-heading text-lg font-bold"
            >
              Recent updates
            </h2>
            {Boolean(dashboard?.notifications.length) && (
              <Link
                href="/notifications"
                className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                All notifications
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>

          {status !== null ? (
            <EmptyState
              variant="error"
              title="Updates could not be loaded"
              description="Please try again when the learning service is available."
            />
          ) : dashboard?.notifications.length ? (
            <div className="surface divide-y divide-border overflow-hidden">
              {dashboard.notifications.slice(0, 5).map((notification) => (
                <Link
                  key={notification.id}
                  href={notification.link ?? "/notifications"}
                  className="group flex items-start gap-3.5 px-5 py-4 transition-colors duration-150 hover:bg-muted/40"
                >
                  <span
                    aria-hidden="true"
                    className={
                      notification.read
                        ? "mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground/30"
                        : "mt-1.5 size-2 shrink-0 rounded-full bg-brand-blue ring-4 ring-brand-blue/15"
                    }
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium transition-colors group-hover:text-brand-blue-soft">
                      {notification.title}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {notification.body}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatDate(notification.createdAt)}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Bell}
              title="No recent updates"
              description="New course announcements and account notifications will show up here."
            />
          )}
        </section>
      </DashboardItem>

      {isStudent && (
        <DashboardItem>
          <div className="grid gap-8 xl:grid-cols-2">
            <section aria-labelledby="dashboard-assignments-heading">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2
                  id="dashboard-assignments-heading"
                  className="font-heading text-lg font-bold"
                >
                  Assignments
                </h2>
                {assignments.length > 0 && (
                  <Link
                    href="/assignments"
                    className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    View all
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                )}
              </div>

              {status !== null ? (
                <EmptyState
                  variant="error"
                  title="Assignments could not be loaded"
                  description="Please try again when the learning service is available."
                />
              ) : assignments.length ? (
                <div className="surface divide-y divide-border overflow-hidden">
                  {assignments.slice(0, 5).map((assignment) => (
                    <div
                      key={assignment.id}
                      className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/30"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {assignment.title}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {assignment.courseTitle}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-muted/70 px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
                        {formatDate(assignment.dueAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title="No upcoming assignments"
                  description="Published coursework from your enrolled courses will appear here."
                />
              )}
            </section>

            <section aria-labelledby="dashboard-results-heading">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2
                  id="dashboard-results-heading"
                  className="font-heading text-lg font-bold"
                >
                  Recent assessment results
                </h2>
                {Boolean(dashboard?.assessmentResults.length) && (
                  <Link
                    href="/results"
                    className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Full history
                    <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                )}
              </div>

              {status !== null ? (
                <EmptyState
                  variant="error"
                  title="Assessment results could not be loaded"
                  description="Please try again when the learning service is available."
                />
              ) : dashboard?.assessmentResults.length ? (
                <div className="surface divide-y divide-border overflow-hidden">
                  {dashboard.assessmentResults.map((result) => (
                    <div
                      key={result.id}
                      className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CheckCircle2
                          aria-hidden="true"
                          className={
                            result.passed
                              ? "size-4 shrink-0 text-emerald-500"
                              : "size-4 shrink-0 text-muted-foreground"
                          }
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {result.assessment?.title ?? "Assessment"}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDate(result.submittedAt)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={
                          result.passed
                            ? "shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-500"
                            : "shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground"
                        }
                      >
                        {Math.round(result.percentage)}%
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={GraduationCap}
                  title="No assessment results yet"
                  description="Your graded quiz and assessment scores will appear here."
                  action={
                    <Button
                      asChild
                      variant="outline"
                      className="group rounded-md transition-all duration-200 hover:border-primary/40"
                    >
                      <Link href="/results">
                        View results
                        <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </Link>
                    </Button>
                  }
                />
              )}
            </section>
          </div>
        </DashboardItem>
      )}
    </DashboardStagger>
  );
}