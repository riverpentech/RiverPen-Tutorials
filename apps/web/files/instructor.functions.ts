import { z } from "zod";
import {
    audit,
    getActor,
    httpError,
    notifyUser,
    nowIso,
    requireActive,
    requireAdmin,
    toNumber,
} from "";

// Instructor onboarding and verification. A learner applies, an administrator
// decides, and only the server can grant instructor privileges.

const applicationFields = z.object({
    full_name: z.string().min(3).max(120),
    phone: z.string().min(7).max(20),
    expertise: z.string().min(2).max(120),
    bio: z.string().min(40).max(4000),
    qualifications: z.string().max(2000).optional(),
    certifications: z.string().max(2000).optional(),
    experience_years: z.number().min(0).max(60).optional(),
    photo_url: z.string().max(600).optional(),
    document_uris: z.array(z.string().max(600)).max(6).optional(),
});

export const getMyInstructorApplication = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const page = await services.entities.InstructorApplication.filter(
            { user_id: actor.id },
            { sort: "-created_date", limit: 1 },
        );
        return {
            actor,
            application: page.items?.[0] || null,
            isInstructor: actor.isInstructor,
        };
    });

export const submitInstructorApplication = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(applicationFields)
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));
        if (actor.isInstructor) throw httpError("You are already a verified instructor.", 400);

        const existingPage = await services.entities.InstructorApplication.filter(
            { user_id: actor.id },
            { sort: "-created_date", limit: 1 },
        );
        const existing = existingPage.items?.[0];
        if (existing && ["pending", "under_review", "approved"].includes(existing.status)) {
            throw httpError("Your application is already with the review team.", 400);
        }

        const payload = {
            ...data,
            user_id: actor.id,
            email: actor.email,
            status: "pending",
            submitted_at: nowIso(),
            review_note: "",
        };

        const application = existing
            ? await services.entities.InstructorApplication.update(existing.id, payload)
            : await services.entities.InstructorApplication.create(payload);

        await audit(services, {
            actor,
            action: "instructor.applied",
            entityType: "InstructorApplication",
            entityId: application.id,
            summary: `${actor.full_name} applied to teach ${data.expertise}`,
        });
        return application;
    });

export const updateMyProfile = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            full_name: z.string().min(2).max(120).optional(),
            headline: z.string().max(160).optional(),
            bio: z.string().max(4000).optional(),
            phone: z.string().max(20).optional(),
            avatar_url: z.string().max(600).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const me = await base44.auth.updateMe(data);
        return { ...me, ...data, id: actor.id };
    });

export const listInstructorApplications = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ status: z.string().max(30).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const query = data.status && data.status !== "all" ? { status: data.status } : {};
        const page = await services.entities.InstructorApplication.filter(query, { sort: "-created_date", limit: 100 });
        return page.items || [];
    });

export const reviewInstructorApplication = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            applicationId: z.string().min(1),
            decision: z.enum(["under_review", "approved", "rejected", "suspended"]),
            note: z.string().max(1000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const application = await services.entities.InstructorApplication.get(data.applicationId).catch(() => null);
        if (!application) throw httpError("Application not found.", 404);
        if (data.decision === "rejected" && !data.note) {
            throw httpError("Explain what needs to change so the applicant can resubmit.", 400);
        }

        const updated = await services.entities.InstructorApplication.update(application.id, {
            status: data.decision,
            review_note: data.note || application.review_note || "",
            reviewed_by: admin.id,
            reviewed_at: nowIso(),
        });

        if (data.decision === "approved") {
            try {
                await services.entities.User.update(application.user_id, {
                    is_instructor: true,
                    instructor_since: nowIso(),
                    headline: application.expertise,
                    bio: application.bio,
                    phone: application.phone,
                    avatar_url: application.photo_url || "",
                });
            } catch {
                throw httpError("Instructor privileges could not be granted. Check the user record.", 500);
            }
        }
        if (data.decision === "suspended") {
            try {
                await services.entities.User.update(application.user_id, { is_instructor: false });
            } catch {
                // Ignore: the application itself is already suspended.
            }
        }

        await notifyUser(services, {
            userId: application.user_id,
            title:
                data.decision === "approved"
                    ? "You're approved as an instructor"
                    : data.decision === "rejected"
                        ? "Instructor application needs changes"
                        : `Application ${data.decision.replace("_", " ")}`,
            body:
                data.decision === "approved"
                    ? "Your instructor application was approved. Your instructor workspace is now open."
                    : data.note || "An administrator reviewed your application.",
            type: "instructor_application",
            link: "/instructor",
        });
        await audit(services, {
            actor: admin,
            action: `instructor.${data.decision}`,
            entityType: "InstructorApplication",
            entityId: application.id,
            summary: `Set application to ${data.decision} for ${application.full_name}`,
            details: { note: data.note || null },
        });
        return updated;
    });

export const getCourseLearners = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        if (!course) throw httpError("Course not found.", 404);
        if (!actor.isAdmin && course.instructor_id !== actor.id) {
            throw httpError("You can only view learners in your own courses.", 403);
        }
        const [enrolmentPage, progressPage] = await Promise.all([
            services.entities.Enrolment.filter({ course_id: course.id }, { sort: "-created_date", limit: 200 }),
            services.entities.LessonProgress.filter({ course_id: course.id, completed: true }, { limit: 500 }),
        ]);
        const completions = progressPage.items || [];
        return {
            course: { id: course.id, title: course.title, status: course.status },
            learners: (enrolmentPage.items || []).map((enrolment) => ({
                id: enrolment.id,
                learner_id: enrolment.learner_id,
                learner_name: enrolment.learner_name,
                learner_email: enrolment.learner_email,
                status: enrolment.status,
                progress_percent: enrolment.progress_percent || 0,
                lessons_completed: completions.filter((record) => record.learner_id === enrolment.learner_id).length,
                enrolled_at: enrolment.enrolled_at,
                last_activity_at: enrolment.last_activity_at,
            })),
        };
    });

export const getInstructorAnalytics = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().max(80).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        if (!actor.isInstructor) throw httpError("Instructor privileges are required.", 403);

        const coursePage = await services.entities.Course.filter({ instructor_id: actor.id }, { limit: 100 });
        const courses = data.courseId ? (coursePage.items || []).filter((course) => course.id === data.courseId) : coursePage.items || [];
        const courseIds = courses.map((course) => course.id);
        if (!courseIds.length) {
            return { courses: [], rows: [], totals: { learners: 0, completed: 0, revenue: 0, averageProgress: 0 } };
        }

        const [enrolmentPage, paymentPage] = await Promise.all([
            services.entities.Enrolment.filter({ course_id: { $in: courseIds } }, { limit: 500 }),
            services.entities.Payment.filter(
                { course_id: { $in: courseIds }, status: "successful" },
                { limit: 500 },
            ),
        ]);
        const enrolments = enrolmentPage.items || [];
        const payments = paymentPage.items || [];

        const rows = courses.map((course) => {
            const scoped = enrolments.filter((enrolment) => enrolment.course_id === course.id);
            const completed = scoped.filter((enrolment) => enrolment.status === "completed").length;
            const active = scoped.filter((enrolment) => enrolment.status === "active").length;
            const revenue = payments
                .filter((payment) => payment.course_id === course.id)
                .reduce((sum, payment) => sum + toNumber(payment.amount), 0);
            return {
                id: course.id,
                title: course.title,
                status: course.status,
                rating: course.rating || 0,
                review_count: course.review_count || 0,
                learners: scoped.length,
                active,
                completed,
                completionRate: scoped.length ? Math.round((completed / scoped.length) * 100) : 0,
                revenue,
            };
        });

        return {
            courses,
            rows,
            totals: {
                learners: enrolments.length,
                completed: enrolments.filter((enrolment) => enrolment.status === "completed").length,
                revenue: payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0),
                averageProgress: enrolments.length
                    ? Math.round(enrolments.reduce((sum, enrolment) => sum + toNumber(enrolment.progress_percent), 0) / enrolments.length)
                    : 0,
            },
        };
    });