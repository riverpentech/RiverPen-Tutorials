import { z } from "zod";
import {
    audit,
    getActor,
    httpError,
    notifyAdmins,
    notifyUser,
    nowIso,
    requireActive,
    toNumber,
} from "";
import { findAccessEnrolment, findEnrolments } from "";

// Engagement domain: verified reviews, lesson discussions, reporting and the
// in-app notification inbox. Interactions stay available when other services are
// degraded; only the persistence step can fail, and it fails loudly.

async function refreshCourseRating(services, courseId) {
    try {
        const page = await services.entities.CourseReview.filter(
            { course_id: courseId, status: "published" },
            { limit: 500 },
        );
        const reviews = page.items || [];
        const rating = reviews.length
            ? Math.round((reviews.reduce((sum, review) => sum + toNumber(review.rating), 0) / reviews.length) * 10) / 10
            : 0;
        await services.entities.Course.update(courseId, { rating, review_count: reviews.length });
    } catch {
        // The aggregate is derived data; never block the learner's review on it.
    }
}

async function requireCourseInteraction(services, actor, courseId) {
    const enrolment = await findAccessEnrolment(services, actor.id, courseId);
    if (enrolment) return { enrolment, role: "learner" };
    const course = await services.entities.Course.get(courseId).catch(() => null);
    if (!course) throw httpError("Course not found.", 404);
    if (course.instructor_id === actor.id) return { enrolment: null, role: "instructor", course };
    if (actor.isAdmin) return { enrolment: null, role: "admin", course };
    throw httpError("Enrol in this course to join the discussion.", 403);
}

export const listCourseReviews = createServerFn({ method: "GET" })
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const page = await base44.entities.CourseReview.filter(
            { course_id: data.courseId, status: "published" },
            { sort: "-created_date", limit: 30 },
        );
        return page.items || [];
    });

export const createCourseReview = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            rating: z.number().min(1).max(5),
            title: z.string().max(140).optional(),
            body: z.string().max(3000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const enrolments = await findEnrolments(services, actor.id, data.courseId);
        const eligible = enrolments.find((enrolment) => ["active", "completed"].includes(enrolment.status));
        if (!eligible) throw httpError("Only learners enrolled in this course can review it.", 403);

        const existing = await services.entities.CourseReview.filter(
            { course_id: data.courseId, learner_id: actor.id },
            { limit: 1 },
        );
        if (existing.items?.length) throw httpError("You have already reviewed this course.", 400);

        const course = await services.entities.Course.get(data.courseId);
        const review = await services.entities.CourseReview.create({
            course_id: data.courseId,
            course_title: course.title,
            learner_id: actor.id,
            learner_name: actor.full_name,
            rating: Math.round(data.rating),
            title: data.title || "",
            body: data.body || "",
            status: "published",
        });
        await refreshCourseRating(services, data.courseId);
        await notifyUser(services, {
            userId: course.instructor_id,
            title: "New course review",
            body: `${actor.full_name} rated "${course.title}" ${Math.round(data.rating)}/5.`,
            type: "review_created",
            link: `/instructor/courses/${course.id}`,
        });
        return review;
    });

export const updateCourseReview = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            reviewId: z.string().min(1),
            rating: z.number().min(1).max(5).optional(),
            title: z.string().max(140).optional(),
            body: z.string().max(3000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const review = await services.entities.CourseReview.get(data.reviewId).catch(() => null);
        if (!review) throw httpError("Review not found.", 404);
        if (review.learner_id !== actor.id && !actor.isAdmin) throw httpError("You can only edit your own review.", 403);

        const updated = await services.entities.CourseReview.update(review.id, {
            ...(data.rating ? { rating: Math.round(data.rating) } : {}),
            ...(typeof data.title === "string" ? { title: data.title } : {}),
            ...(typeof data.body === "string" ? { body: data.body } : {}),
        });
        await refreshCourseRating(services, review.course_id);
        return updated;
    });

export const deleteCourseReview = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ reviewId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const review = await services.entities.CourseReview.get(data.reviewId).catch(() => null);
        if (!review) throw httpError("Review not found.", 404);
        if (review.learner_id !== actor.id && !actor.isAdmin) throw httpError("You can only delete your own review.", 403);
        await services.entities.CourseReview.delete(review.id);
        await refreshCourseRating(services, review.course_id);
        return { success: true };
    });

export const listDiscussion = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1), lessonId: z.string().max(80).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        await requireCourseInteraction(services, actor, data.courseId);

        const query = { course_id: data.courseId, status: "visible" };
        if (data.lessonId) query.lesson_id = data.lessonId;
        const page = await services.entities.DiscussionPost.filter(query, { sort: "created_date", limit: 200 });
        const posts = page.items || [];
        const roots = posts.filter((post) => !post.parent_id);
        return roots.map((post) => ({
            ...post,
            isMine: post.author_id === actor.id,
            replies: posts
                .filter((reply) => reply.parent_id === post.id)
                .map((reply) => ({ ...reply, isMine: reply.author_id === actor.id })),
        }));
    });

export const createDiscussionPost = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            lessonId: z.string().max(80).optional(),
            parentId: z.string().max(80).optional(),
            body: z.string().min(2).max(4000),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));
        const access = await requireCourseInteraction(services, actor, data.courseId);

        let parent = null;
        if (data.parentId) {
            parent = await services.entities.DiscussionPost.get(data.parentId).catch(() => null);
            if (!parent || parent.course_id !== data.courseId) throw httpError("The question you replied to was not found.", 404);
            if (parent.parent_id) throw httpError("Replies are one level deep — reply to the original question.", 400);
        }

        const post = await services.entities.DiscussionPost.create({
            course_id: data.courseId,
            lesson_id: data.lessonId || parent?.lesson_id || "",
            parent_id: data.parentId || "",
            body: data.body,
            author_id: actor.id,
            author_name: actor.full_name,
            author_role: access.role,
            status: "visible",
        });

        const course = await services.entities.Course.get(data.courseId);
        const targetUserId = parent ? parent.author_id : course.instructor_id;
        if (targetUserId && targetUserId !== actor.id) {
            await notifyUser(services, {
                userId: targetUserId,
                title: parent ? "New reply to your question" : "New question in your course",
                body: `${actor.full_name} posted in "${course.title}".`,
                type: "discussion_reply",
                link: data.lessonId ? `/learn/${data.courseId}/${data.lessonId}` : `/learn/${data.courseId}`,
            });
        }
        return post;
    });

export const deleteDiscussionPost = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ postId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const post = await services.entities.DiscussionPost.get(data.postId).catch(() => null);
        if (!post) throw httpError("Post not found.", 404);
        const course = await services.entities.Course.get(post.course_id).catch(() => null);
        const isOwner = post.author_id === actor.id;
        const isCourseInstructor = course?.instructor_id === actor.id;
        if (!isOwner && !isCourseInstructor && !actor.isAdmin) throw httpError("You cannot delete this post.", 403);

        await services.entities.DiscussionPost.deleteMany({ parent_id: post.id });
        await services.entities.DiscussionPost.delete(post.id);
        return { success: true };
    });

export const reportContent = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            contentType: z.enum(["review", "discussion", "course", "lesson"]),
            contentId: z.string().min(1),
            courseId: z.string().max(80).optional(),
            reason: z.string().min(2).max(200),
            details: z.string().max(1000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const report = await services.entities.ContentReport.create({
            content_type: data.contentType,
            content_id: data.contentId,
            course_id: data.courseId || "",
            reason: data.reason,
            details: data.details || "",
            reporter_id: actor.id,
            status: "open",
        });

        if (data.contentType === "review") {
            try {
                await services.entities.CourseReview.update(data.contentId, { status: "flagged" });
            } catch {
                // Flagging is best-effort; the report itself is the record of record.
            }
        }
        if (data.contentType === "discussion") {
            try {
                await services.entities.DiscussionPost.update(data.contentId, { status: "flagged" });
            } catch {
                // Same as above.
            }
        }

        await notifyAdmins(services, {
            title: "Content reported",
            body: `${actor.full_name} reported ${data.contentType}: ${data.reason}.`,
            type: "content_reported",
            link: "/admin/moderation",
        });
        await audit(services, {
            actor,
            action: "content.reported",
            entityType: "ContentReport",
            entityId: report.id,
            summary: `Reported ${data.contentType} (${data.contentId})`,
            details: { reason: data.reason },
        });
        return report;
    });

export const listMyNotifications = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const page = await services.entities.Notification.filter(
            { user_id: actor.id },
            { sort: "-created_date", limit: 60 },
        );
        const items = page.items || [];
        return { items, unread: items.filter((item) => !item.read).length };
    });

export const markNotificationsRead = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ notificationId: z.string().max(80).optional(), all: z.boolean().optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        if (data.all) {
            await services.entities.Notification.updateMany(
                { user_id: actor.id, read: false },
                { $set: { read: true } },
            );
            return { success: true };
        }
        if (!data.notificationId) throw httpError("No notification selected.", 400);
        await services.entities.Notification.updateMany(
            { id: data.notificationId, user_id: actor.id },
            { $set: { read: true } },
        );
        return { success: true };
    });

export const markUnreadSince = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ since: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        await services.entities.Notification.updateMany(
            { user_id: actor.id, read: false, created_date: { $gte: data.since } },
            { $set: { read: true } },
        );
        return { success: true, at: nowIso() };
    });