"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { CheckCircle2, CreditCard, LogIn, PlayCircle } from "lucide-react";
import { toast } from "@/lib/notifications";
import { enrolInFreeCourse, getCourseAccess } from "@/files/enrolment.functions";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import MpesaCheckoutDialog from "@/components/MpesaCheckoutDialog";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

export default function EnrolPanel({ course }) {
    const { isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
    const [checkoutOpen, setCheckoutOpen] = useState(false);
    const router = useRouter();
    const queryClient = useQueryClient();
    const enrol = enrolInFreeCourse;

    const { data: access, isLoading, error: accessError } = useClientQuery(
        getCourseAccess,
        ["course-access", course.id],
        { courseId: course.id },
        { enabled: Boolean(isAuthenticated) },
    );

    const mutation = useMutation({
        mutationFn: () => enrol({ data: { courseId: course.id } }),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ["course-access", course.id] });
            queryClient.invalidateQueries({ queryKey: ["my-enrolments"] });
            toast.success(result.alreadyEnrolled ? "You are already enrolled." : "Enrolled — opening your course.");
            router.push(`/learn/${encodeURIComponent(course.id)}`);
        },
        onError: (error) => toast.error(error?.message || "Enrolment could not be completed."),
    });

    const price = Number(course.price || 0);

    return (
        <div className="surface overflow-hidden shadow-[0_24px_60px_-32px_rgba(15,30,61,0.35)]">
            {course.thumbnail_url && (
                <Image src={course.thumbnail_url} alt="" width={800} height={500} unoptimized className="aspect-[16/10] w-full object-cover" />
            )}
            <div className="p-6">
                <p className="font-heading text-[26px] font-bold">{formatPrice(price, course.currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                    {price > 0 ? "One-time payment via M-Pesa" : "Free course — enrol instantly"}
                </p>

                {isLoadingAuth || isLoading ? (
                    <div className="mt-5 h-10 w-full animate-pulse rounded-lg bg-muted" />
                ) : !isAuthenticated ? (
                    <Button className="mt-5 w-full bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => navigateToLogin()}>
                        <LogIn className="mr-1.5 h-4 w-4" /> Sign in to enrol
                    </Button>
                ) : access?.enrolled ? (
                    <Button asChild className="mt-5 w-full">
                        <Link href={`/learn/${encodeURIComponent(course.id)}`}>
                            <PlayCircle className="mr-1.5 h-4 w-4" /> Continue learning
                        </Link>
                    </Button>
                ) : access?.pending ? (
                    <Button className="mt-5 w-full bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => setCheckoutOpen(true)}>
                        <CreditCard className="mr-1.5 h-4 w-4" /> Complete payment
                    </Button>
                ) : price > 0 ? (
                    <Button className="mt-5 w-full bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => setCheckoutOpen(true)}>
                        <CreditCard className="mr-1.5 h-4 w-4" /> Enrol and pay with M-Pesa
                    </Button>
                ) : (
                    <Button className="mt-5 w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                        {mutation.isPending ? "Enrolling…" : "Enrol for free"}
                    </Button>
                )}

                {access?.enrolled && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" /> You have access to this course
                    </p>
                )}
                {accessError && !access && (
                    <p className="mt-3 text-xs text-warning" role="status">
                        We could not verify your enrolment status — enrolling again is safe; the platform prevents duplicates.
                    </p>
                )}
                {access?.pending && (
                    <p className="mt-3 text-xs text-warning">
                        Payment pending — access activates once Safaricom confirms your M-Pesa transaction.
                    </p>
                )}

                <ul className="mt-5 space-y-2.5 border-t border-border/70 pt-5 text-sm text-muted-foreground">
                    <li>{course.lesson_count || 0} lessons across the published curriculum</li>
                    <li>Quizzes marked on the server, assignments graded by the instructor</li>
                    <li>Progress saved so you can resume exactly where you stopped</li>
                </ul>
            </div>

            <MpesaCheckoutDialog course={course} open={checkoutOpen} onOpenChange={setCheckoutOpen} />
        </div>
    );
}
