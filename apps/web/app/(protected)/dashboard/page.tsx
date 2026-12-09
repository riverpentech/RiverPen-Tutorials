import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/shared/PageHeader";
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
  {
    title: "Profile",
    description: "Manage your account details and preferences.",
    href: "/profile",
    icon: UserRound,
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
  {
    title: "Profile",
    description: "Manage your account details and preferences.",
    href: "/profile",
    icon: UserRound,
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
  const stats = isStudent
    ? [
        {
          label: "Active courses",
          value: dashboard ? (dashboard.stats.activeCourses ?? 0) : "—",
        },
        {
          label: "Courses completed",
          value: dashboard ? (dashboard.stats.completedCourses ?? 0) : "—",
        },
        {
          label: "Pending payments",
          value: dashboard ? (dashboard.stats.pendingPayments ?? 0) : "—",
        },
        {
          label: "Lessons completed",
          value: dashboard ? (dashboard.stats.lessonsCompleted ?? 0) : "—",
        },
      ]
    : [
        {
          label: "Published courses",
          value: dashboard ? (dashboard.stats.publishedCourses ?? 0) : "—",
        },
        {
          label: "Total enrolments",
          value: dashboard ? (dashboard.stats.totalEnrolments ?? 0) : "—",
        },
        {
          label: "Pending payments",
          value: dashboard ? (dashboard.stats.pendingPayments ?? 0) : "—",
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
    <div className="space-y-8">
      <PageHeader
        title={`Hi There!`}
        description="Your learning space, account links, and course activity."
        actions={
          <Button asChild size="sm">
            <Link href={primaryHref}>
              {primaryAction}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      <section
        aria-label="Dashboard summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.map(({ label, value }) => (
          <div className="surface p-5" key={label}>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 font-heading text-3xl font-bold tabular-nums">
              {value}
            </p>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="dashboard-start-heading"
        className="surface relative overflow-hidden p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-primary/5 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {isStudent
              ? "Your learning at a glance"
              : "Your platform at a glance"}
          </div>
          <h2
            id="dashboard-start-heading"
            className="font-heading text-2xl font-bold tracking-tight sm:text-3xl"
          >
            {isStudent ? "Make your next step count." : "Keep learning moving."}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            {isStudent
              ? "Continue a course, catch up on coursework, or explore a new subject."
              : "Review course activity, support learners, and keep your content up to date."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={primaryHref}>{primaryAction}</Link>
            </Button>
            {isStudent && (
              <Button asChild variant="outline">
                <Link href="/my-courses">View my courses</Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="dashboard-links-heading">
        <div className="mb-4">
          <h2
            id="dashboard-links-heading"
            className="font-heading text-lg font-bold"
          >
            {isStudent ? "Your learning tools" : "Platform tools"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Jump directly to the areas you use most.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {links.map(({ title, description, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="surface group flex min-h-36 flex-col p-5 transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="mb-4 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="flex items-center gap-2 font-semibold">
                {title}
                <ArrowRight
                  className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1 text-sm leading-5 text-muted-foreground">
                {description}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="dashboard-courses-heading">
        <div className="mb-4">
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
        {status !== null ? (
          <EmptyState
            title="Course activity could not be loaded"
            description="The learning service is temporarily unavailable. Please try again shortly."
          />
        ) : !dashboard?.courses.length ? (
          <EmptyState
            title={isStudent ? "No course activity yet" : "No courses to show"}
            description={
              isStudent
                ? "Browse the catalogue and enrol in a course to see your progress here."
                : "Courses you manage will appear here once they are created."
            }
            action={
              <Button asChild variant="outline">
                <Link href={isStudent ? "/courses" : "/instructor/courses"}>
                  {isStudent ? "Explore the catalogue" : "Manage courses"}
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
              return (
                <article className="surface p-5" key={course.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold">{course.title}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {course.description ?? course.status ?? "Course"}
                      </p>
                    </div>
                    {!isStudent && (
                      <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                        {course.status?.toLowerCase() ?? "draft"}
                      </span>
                    )}
                  </div>
                  {isStudent ? (
                    <>
                      <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {course.lessonsCompleted ?? 0} of{" "}
                          {course.totalLessons ?? 0} required lessons
                        </span>
                        <span>{progress}%</span>
                      </div>
                      <div
                        aria-label={`${progress}% complete`}
                        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full rounded-full bg-primary transition-[width]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="mt-5 flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">
                          {course.status === "PENDING_PAYMENT"
                            ? formatPrice(
                                course.price,
                                course.currency ?? "KES",
                              )
                            : (course.status ?? "Enrolled").toLowerCase()}
                        </span>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/courses/${course.slug}`}>
                            {course.status === "PENDING_PAYMENT"
                              ? "Complete enrolment"
                              : "Continue"}
                          </Link>
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                      <span className="text-sm text-muted-foreground">
                        {course.enrolmentCount ?? 0} learners
                      </span>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/instructor/courses/${course.id}`}>
                          Manage course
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

      <section aria-labelledby="dashboard-notifications-heading">
        <div className="mb-4">
          <h2
            id="dashboard-notifications-heading"
            className="font-heading text-lg font-bold"
          >
            Recent updates
          </h2>
        </div>
        {status !== null ? (
          <EmptyState
            title="Updates could not be loaded"
            description="Please try again when the learning service is available."
          />
        ) : dashboard?.notifications.length ? (
          <div className="surface divide-y divide-border">
            {dashboard.notifications.slice(0, 5).map((notification) => (
              <Link
                className="flex items-start gap-3 px-5 py-4 transition-colors hover:bg-muted/40"
                href={notification.link ?? "/notifications"}
                key={notification.id}
              >
                <span
                  aria-hidden="true"
                  className={
                    notification.read
                      ? "mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground/30"
                      : "mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {notification.title}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {notification.body}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDate(notification.createdAt)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No recent updates"
            description="New course and account notifications will show up here."
          />
        )}
      </section>

      {isStudent && (
        <div className="grid gap-8 xl:grid-cols-2">
          <section aria-labelledby="dashboard-assignments-heading">
            <div className="mb-4">
              <h2
                id="dashboard-assignments-heading"
                className="font-heading text-lg font-bold"
              >
                Assignments
              </h2>
            </div>
            {status !== null ? (
              <EmptyState
                title="Assignments could not be loaded"
                description="Please try again when the learning service is available."
              />
            ) : assignments.length ? (
              <div className="surface divide-y divide-border">
                {assignments.slice(0, 5).map((assignment) => (
                  <div
                    className="flex items-center justify-between gap-4 px-5 py-4"
                    key={assignment.id}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {assignment.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {assignment.courseTitle}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDate(assignment.dueAt)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No upcoming assignments"
                description="Published assignments from your enrolled courses will appear here."
              />
            )}
          </section>

          <section aria-labelledby="dashboard-results-heading">
            <div className="mb-4">
              <h2
                id="dashboard-results-heading"
                className="font-heading text-lg font-bold"
              >
                Recent assessment results
              </h2>
            </div>
            {status !== null ? (
              <EmptyState
                title="Assessment results could not be loaded"
                description="Please try again when the learning service is available."
              />
            ) : dashboard?.assessmentResults.length ? (
              <div className="surface divide-y divide-border">
                {dashboard.assessmentResults.map((result) => (
                  <div
                    className="flex items-center justify-between gap-4 px-5 py-4"
                    key={result.id}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CheckCircle2
                        aria-hidden="true"
                        className={
                          result.passed
                            ? "size-4 shrink-0 text-primary"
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
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {Math.round(result.percentage)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No assessment results yet"
                description="Your graded assessment results will appear here."
                action={
                  <Button asChild variant="outline">
                    <Link href="/results">View results</Link>
                  </Button>
                }
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
