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
import {
    ACCESS_STATUSES,
    findAccessEnrolment,
    findEnrolments,
    syncCourseEnrolmentCount,
} from "";

export const enrolInFreeCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        if (!course || course.status !== "published") throw httpError("This course is not open for enrolment.", 404);
        if (toNumber(course.price) > 0) throw httpError("This course requires payment.", 400);

        const existing = await findAccessEnrolment(services, actor.id, course.id);
        if (existing) return { enrolment: existing, alreadyEnrolled: true };

        const enrolments = await findEnrolments(services, actor.id, course.id);
        const pending = enrolments.find((enrolment) => enrolment.status === "pending_payment");

        const enrolment = pending
            ? await services.entities.Enrolment.update(pending.id, {
                status: "active",
                payment_required: false,
                enrolled_at: nowIso(),
            })
            : await services.entities.Enrolment.create({
                learner_id: actor.id,
                learner_email: actor.email,
                learner_name: actor.full_name,
                course_id: course.id,
                course_title: course.title,
                instructor_id: course.instructor_id,
                status: "active",
                payment_required: false,
                amount_paid: 0,
                currency: course.currency || "KES",
                enrolled_at: nowIso(),
                progress_percent: 0,
                lessons_completed: 0,
            });

        await syncCourseEnrolmentCount(services, course.id);
        await notifyUser(services, {
            userId: actor.id,
            title: "You're enrolled",
            body: `You now have access to "${course.title}".`,
            type: "enrolment_created",
            link: `/learn/${course.id}`,
        });
        await notifyUser(services, {
            userId: course.instructor_id,
            title: "New learner enrolled",
            body: `${actor.full_name} enrolled in "${course.title}".`,
            type: "enrolment_created",
            link: `/instructor/courses/${course.id}`,
        });
        await audit(services, {
            actor,
            action: "enrolment.created",
            entityType: "Enrolment",
            entityId: enrolment.id,
            summary: `Enrolled in free course "${course.title}"`,
        });

        return { enrolment, alreadyEnrolled: false };
    });

export const getMyEnrolments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const page = await services.entities.Enrolment.filter(
            { learner_id: actor.id },
            { sort: "-updated_date", limit: 100 },
        );
        const enrolments = page.items || [];
        const ids = [...new Set(enrolments.map((enrolment) => enrolment.course_id))].filter(Boolean);
        let courses = [];
        if (ids.length) {
            const coursePage = await services.entities.Course.filter({ id: { $in: ids } }, { limit: 100 });
            courses = coursePage.items || [];
        }
        const byId = new Map(courses.map((course) => [course.id, course]));
        return {
            enrolments: enrolments.map((enrolment) => ({
                ...enrolment,
                course: byId.get(enrolment.course_id) || null,
            })),
            active: enrolments.filter((enrolment) => enrolment.status === "active").length,
            completed: enrolments.filter((enrolment) => enrolment.status === "completed").length,
            pending: enrolments.filter((enrolment) => enrolment.status === "pending_payment").length,
        };
    });

export const getCourseAccess = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const enrolments = await findEnrolments(services, actor.id, data.courseId);
        const access = enrolments.find((enrolment) => ACCESS_STATUSES.includes(enrolment.status)) || null;
        return {
            enrolled: Boolean(access),
            enrolment: access,
            pending: enrolments.find((enrolment) => enrolment.status === "pending_payment") || null,
            isInstructorOfCourse: false,
        };
    });

export const listEnrolments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(
        z.object({
            status: z.string().max(30).optional(),
            courseId: z.string().max(80).optional(),
            instructorId: z.string().max(80).optional(),
            limit: z.number().int().min(1).max(100).optional(),
            cursor: z.string().max(200).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireAdmin(await getActor(services, context.user));
        const query = {};
        if (data.status) query.status = data.status;
        if (data.courseId) query.course_id = data.courseId;
        if (data.instructorId) query.instructor_id = data.instructorId;

        const page = await services.entities.Enrolment.filter(query, {
            sort: "-created_date",
            limit: data.limit || 25,
            ...(data.cursor ? { cursor: data.cursor } : {}),
        });
        return { items: page.items || [], nextCursor: page.next_cursor || null, hasMore: Boolean(page.has_more), actor: actor.id };
    });

export const setEnrolmentStatus = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            enrolmentId: z.string().min(1),
            status: z.enum(["active", "completed", "cancelled", "suspended", "refunded"]),
            note: z.string().max(400).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireAdmin(await getActor(services, context.user));
        const enrolment = await services.entities.Enrolment.get(data.enrolmentId);

        const updated = await services.entities.Enrolment.update(enrolment.id, {
            status: data.status,
            ...(data.status === "completed" ? { completed_at: nowIso(), progress_percent: 100 } : {}),
        });
        await syncCourseEnrolmentCount(services, enrolment.course_id);
        await notifyUser(services, {
            userId: enrolment.learner_id,
            title: `Enrolment ${data.status}`,
            body: data.note || `Your enrolment in "${enrolment.course_title}" is now ${data.status.replace("_", " ")}.`,
            type: "enrolment_updated",
            link: "/my-courses",
        });
        await audit(services, {
            actor,
            action: `enrolment.${data.status}`,
            entityType: "Enrolment",
            entityId: enrolment.id,
            summary: `Set enrolment for "${enrolment.course_title}" to ${data.status}`,
            details: { note: data.note || null },
        });
        return updated;
    });