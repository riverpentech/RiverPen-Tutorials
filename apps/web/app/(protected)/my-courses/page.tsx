import Link from "next/link";
import { redirect } from "next/navigation";

import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { serverApiRequest } from "@/lib/server-api";
import { getCurrentUser } from "@/lib/server-auth";

import CourseSection from "./_components/CourseSection";
import EnrolledCourseRow from "./_components/EnrolledCourseRow";
import EnrolmentHistoryRow from "./_components/EnrolmentHistoryRow";
import PendingPaymentRow from "./_components/PendingPaymentRow";
import type { EnrolmentItem } from "./types";

const HISTORY_STATUSES = new Set(["CANCELLED", "SUSPENDED", "REFUNDED"]);

async function loadMyEnrolments(): Promise<{
    enrolments: EnrolmentItem[];
    status: number | null;
}> {
    const response = await serverApiRequest("learning/enrolments");
    if (!response.ok) {
        return { enrolments: [], status: response.status };
    }

    return {
        enrolments: (await response.json()) as EnrolmentItem[],
        status: null,
    };
}

export default async function MyCoursesPage() {
    const user = await getCurrentUser();
    if (!user) {
        redirect("/signin?next=%2Fmy-courses");
    }

    if (user.role !== "STUDENT") {
        return (
            <div className="space-y-9">
                <PageHeader
                    eyebrow="Learning"
                    title="My courses"
                    description="Learner enrolments are available on student accounts."
                />
                <EmptyState
                    title="Student enrolments live here"
                    description="Switch to your dashboard to manage courses, review submissions, or view platform activity."
                    action={
                        <Button asChild>
                            <Link href="/dashboard">Back to dashboard</Link>
                        </Button>
                    }
                />
            </div>
        );
    }

    const { enrolments, status } = await loadMyEnrolments();
    if (status === 401) {
        redirect("/signin?next=%2Fmy-courses");
    }

    if (status !== null) {
        return (
            <div className="space-y-9">
                <PageHeader
                    eyebrow="Learning"
                    title="My courses"
                    description="Everything you are enrolled in, with the progress the platform has recorded."
                />
                <EmptyState
                    title="We could not load your courses"
                    description="The learning service returned an unexpected response. Please try again in a moment."
                    action={
                        <Button asChild variant="outline">
                            <Link href="/dashboard">Back to dashboard</Link>
                        </Button>
                    }
                />
            </div>
        );
    }

    const pending = enrolments.filter(
        (enrolment) => enrolment.status === "PENDING_PAYMENT",
    );
    const active = enrolments.filter(
        (enrolment) => enrolment.status === "ACTIVE",
    );
    const completed = enrolments.filter(
        (enrolment) => enrolment.status === "COMPLETED",
    );
    const other = enrolments.filter((enrolment) =>
        HISTORY_STATUSES.has(enrolment.status),
    );

    return (
        <div className="space-y-9">
            <PageHeader
                eyebrow="Learning"
                title="My courses"
                description="Everything you are enrolled in, with the progress the platform has recorded."
            />

            {enrolments.length === 0 && (
                <EmptyState
                    title="You haven't enrolled in a course yet"
                    description="Browse the catalogue and enrol in a course."
                    action={
                        <Button asChild className="cursor-none hover:scale-105 text-gray-700 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
                            <Link href="/courses">Browse courses</Link>
                        </Button>
                    }
                />
            )}

            {pending.length > 0 && (
                <CourseSection title="Awaiting payment">
                    {pending.map((enrolment) => (
                        <PendingPaymentRow key={enrolment.id} enrolment={enrolment} />
                    ))}
                </CourseSection>
            )}

            {active.length > 0 && (
                <CourseSection title="In progress">
                    {active.map((enrolment) => (
                        <EnrolledCourseRow key={enrolment.id} enrolment={enrolment} />
                    ))}
                </CourseSection>
            )}

            {completed.length > 0 && (
                <CourseSection title="Completed">
                    {completed.map((enrolment) => (
                        <EnrolledCourseRow
                            key={enrolment.id}
                            enrolment={enrolment}
                            showReview
                        />
                    ))}
                </CourseSection>
            )}

            {other.length > 0 && (
                <CourseSection title="History">
                    {other.map((enrolment) => (
                        <EnrolmentHistoryRow key={enrolment.id} enrolment={enrolment} />
                    ))}
                </CourseSection>
            )}
        </div>
    );
}
