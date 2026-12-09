import { z } from "zod";
import { audit, getActor, httpError, notifyUser, nowIso, requireAdmin, toNumber } from "@/lib/server/platform";

// Administration domain: platform oversight, moderation, configuration and audit.
// Every handler re-checks the admin role on the server.

const asItems = (result) => (Array.isArray(result) ? result : result?.items || []);

async function sumPayments(services, query) {
    try {
        const rows = await services.entities.Payment.aggregate({ query, sum: ["amount"] });
        return toNumber(rows?.rows?.[0]?.sum_amount);
    } catch {
        const page = await services.entities.Payment.filter(query, { limit: 500 });
        return (page.items || []).reduce((sum, payment) => sum + toNumber(payment.amount), 0);
    }
}

export const getAdminOverview = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));

        const [users, applications, publishedCourses, totalCourses, activeEnrolments, completedEnrolments, reports] =
            await Promise.all([
                services.entities.User.list().then(asItems).catch(() => []),
                services.entities.InstructorApplication.filter({ status: { $in: ["pending", "under_review"] } }, { limit: 100 }),
                services.entities.Course.count({ status: "published" }),
                services.entities.Course.count({}),
                services.entities.Enrolment.count({ status: "active" }),
                services.entities.Enrolment.count({ status: "completed" }),
                services.entities.ContentReport.count({ status: "open" }),
            ]);

        const [successVolume, failedCount, pendingCount] = await Promise.all([
            sumPayments(services, { status: "successful" }),
            services.entities.Payment.count({ status: { $in: ["failed", "cancelled", "expired"] } }),
            services.entities.Payment.count({ status: { $in: ["initiated", "pending"] } }),
        ]);

        const instructors = users.filter((user) => user.is_instructor);
        return {
            users: {
                total: users.length,
                admins: users.filter((user) => user.role === "admin").length,
                instructors: instructors.length,
                suspended: users.filter((user) => user.account_status === "suspended").length,
            },
            applications: {
                pending: asItems(applications).length,
            },
            courses: { published: publishedCourses, total: totalCourses },
            enrolments: { active: activeEnrolments, completed: completedEnrolments },
            payments: { volume: successVolume, failed: failedCount, pending: pendingCount },
            moderation: { openReports: reports },
        };
    });

export const listAppUsers = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ q: z.string().max(120).optional(), role: z.string().max(20).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));

        const users = await services.entities.User.list().then(asItems).catch(() => []);
        const term = (data.q || "").toLowerCase().trim();
        return users
            .filter((user) => (data.role && data.role !== "all" ? user.role === data.role : true))
            .filter((user) =>
                term
                    ? `${user.full_name || ""} ${user.email || ""}`.toLowerCase().includes(term)
                    : true,
            )
            .slice(0, 100)
            .map((user) => ({
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                is_instructor: Boolean(user.is_instructor),
                account_status: user.account_status || "active",
                created_date: user.created_date,
            }));
    });

export const setUserRole = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ userId: z.string().min(1), role: z.enum(["admin", "user"]) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        if (data.userId === admin.id && data.role !== "admin") {
            throw httpError("You cannot remove your own administrator role.", 400);
        }
        const updated = await services.entities.User.update(data.userId, { role: data.role });
        await audit(services, {
            actor: admin,
            action: "user.role_changed",
            entityType: "User",
            entityId: data.userId,
            summary: `Set role to ${data.role}`,
        });
        return { id: updated.id, role: updated.role };
    });

export const setUserStatus = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ userId: z.string().min(1), status: z.enum(["active", "suspended", "deactivated"]) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        if (data.userId === admin.id) throw httpError("You cannot suspend your own account.", 400);

        const updated = await services.entities.User.update(data.userId, { account_status: data.status });
        await notifyUser(services, {
            userId: data.userId,
            title: `Account ${data.status}`,
            body: `An administrator set your account status to ${data.status}.`,
            type: "account_status",
            link: "/profile",
        });
        await audit(services, {
            actor: admin,
            action: "user.status_changed",
            entityType: "User",
            entityId: data.userId,
            summary: `Set account status to ${data.status}`,
        });
        return { id: updated.id, account_status: updated.account_status };
    });

export const listCoursesForAdmin = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ status: z.string().max(30).optional(), limit: z.number().int().min(1).max(100).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const query = data.status && data.status !== "all" ? { status: data.status } : {};
        const page = await services.entities.Course.filter(query, { sort: "-updated_date", limit: data.limit || 50 });
        return page.items || [];
    });

export const moderateCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            decision: z.enum(["under_review", "approved", "rejected", "suspended", "published", "archived"]),
            note: z.string().max(1000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        if (!course) throw httpError("Course not found.", 404);
        if (data.decision === "rejected" && !data.note) {
            throw httpError("Tell the instructor what needs to change before rejecting.", 400);
        }

        const patch = {
            status: data.decision,
            review_note: data.note || "",
            ...(data.decision === "published" ? { published_at: course.published_at || nowIso() } : {}),
        };
        const updated = await services.entities.Course.update(course.id, patch);

        await notifyUser(services, {
            userId: course.instructor_id,
            title:
                data.decision === "approved" || data.decision === "published"
                    ? `"${course.title}" was ${data.decision}`
                    : `"${course.title}" is ${data.decision.replace("_", " ")}`,
            body: data.note || "An administrator reviewed your course.",
            type: "course_moderation",
            link: `/instructor/courses/${course.id}`,
        });
        await audit(services, {
            actor: admin,
            action: `course.${data.decision}`,
            entityType: "Course",
            entityId: course.id,
            summary: `Moderated "${course.title}" to ${data.decision}`,
            details: { note: data.note || null },
        });
        return updated;
    });

export const listCategoriesForAdmin = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const page = await services.entities.CourseCategory.list({ sort: "position", limit: 100 });
        return page.items || [];
    });

export const saveCategory = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            categoryId: z.string().optional(),
            name: z.string().min(2).max(80),
            description: z.string().max(300).optional(),
            position: z.number().min(0).max(200).optional(),
            is_active: z.boolean().optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const slug = data.name.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-");
        const payload = {
            name: data.name,
            slug,
            description: data.description || "",
            position: data.position ?? 0,
            is_active: data.is_active !== false,
        };
        const saved = data.categoryId
            ? await services.entities.CourseCategory.update(data.categoryId, payload)
            : await services.entities.CourseCategory.create(payload);
        await audit(services, {
            actor: admin,
            action: data.categoryId ? "category.updated" : "category.created",
            entityType: "CourseCategory",
            entityId: saved.id,
            summary: `Saved category "${data.name}"`,
        });
        return saved;
    });

export const deleteCategory = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ categoryId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const inUse = await services.entities.Course.count({ category_id: data.categoryId });
        if (inUse > 0) throw httpError("Courses still use this category. Reassign them first.", 400);
        await services.entities.CourseCategory.delete(data.categoryId);
        await audit(services, {
            actor: admin,
            action: "category.deleted",
            entityType: "CourseCategory",
            entityId: data.categoryId,
            summary: "Deleted a course category",
        });
        return { success: true };
    });

export const getModerationQueue = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));

        const [reportPage, reviewPage, postPage] = await Promise.all([
            services.entities.ContentReport.filter({ status: "open" }, { sort: "-created_date", limit: 50 }),
            services.entities.CourseReview.filter({ status: "flagged" }, { sort: "-created_date", limit: 50 }),
            services.entities.DiscussionPost.filter({ status: "flagged" }, { sort: "-created_date", limit: 50 }),
        ]);
        return {
            reports: reportPage.items || [],
            reviews: reviewPage.items || [],
            posts: postPage.items || [],
        };
    });

export const moderateReview = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ reviewId: z.string().min(1), status: z.enum(["published", "hidden"]) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const review = await services.entities.CourseReview.update(data.reviewId, { status: data.status });
        const page = await services.entities.CourseReview.filter(
            { course_id: review.course_id, status: "published" },
            { limit: 500 },
        );
        const visible = page.items || [];
        await services.entities.Course.update(review.course_id, {
            rating: visible.length
                ? Math.round((visible.reduce((sum, item) => sum + toNumber(item.rating), 0) / visible.length) * 10) / 10
                : 0,
            review_count: visible.length,
        });
        await audit(services, {
            actor: admin,
            action: `review.${data.status}`,
            entityType: "CourseReview",
            entityId: review.id,
            summary: `Set a review to ${data.status}`,
        });
        return review;
    });

export const moderateDiscussion = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ postId: z.string().min(1), status: z.enum(["visible", "hidden"]) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const post = await services.entities.DiscussionPost.update(data.postId, { status: data.status });
        await audit(services, {
            actor: admin,
            action: `discussion.${data.status}`,
            entityType: "DiscussionPost",
            entityId: post.id,
            summary: `Set a discussion post to ${data.status}`,
        });
        return post;
    });

export const resolveReport = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            reportId: z.string().min(1),
            status: z.enum(["resolved", "dismissed"]),
            note: z.string().max(600).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const report = await services.entities.ContentReport.update(data.reportId, {
            status: data.status,
            resolution_note: data.note || "",
        });
        await audit(services, {
            actor: admin,
            action: `report.${data.status}`,
            entityType: "ContentReport",
            entityId: report.id,
            summary: `Report ${data.status}`,
            details: { note: data.note || null },
        });
        return report;
    });

export const getAuditLog = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ limit: z.number().int().min(1).max(200).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const page = await services.entities.AuditLog.list({ sort: "-created_date", limit: data.limit || 100 });
        return page.items || [];
    });

export const getPlatformSettings = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));
        const page = await services.entities.PlatformSetting.list({ sort: "key", limit: 100 });
        return page.items || [];
    });

export const savePlatformSetting = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            settingId: z.string().optional(),
            key: z.string().min(2).max(80),
            value: z.string().max(2000),
            label: z.string().max(120).optional(),
            description: z.string().max(400).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const admin = requireAdmin(await getActor(services, context.user));
        const payload = {
            key: data.key,
            value: data.value,
            label: data.label || data.key,
            description: data.description || "",
        };
        const saved = data.settingId
            ? await services.entities.PlatformSetting.update(data.settingId, payload)
            : await services.entities.PlatformSetting.create(payload);
        await audit(services, {
            actor: admin,
            action: "setting.saved",
            entityType: "PlatformSetting",
            entityId: saved.id,
            summary: `Set ${data.key}`,
            details: { value: data.value },
        });
        return saved;
    });

export const getAdminAnalytics = createServerFn({ method: "GET" })
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        requireAdmin(await getActor(services, context.user));

        const [coursePage, enrolmentPage, paymentPage, users] = await Promise.all([
            services.entities.Course.filter({ status: "published" }, { limit: 100 }),
            services.entities.Enrolment.filter({}, { limit: 500 }),
            services.entities.Payment.filter({}, { sort: "-created_date", limit: 300 }),
            services.entities.User.list().then(asItems).catch(() => []),
        ]);

        const courses = coursePage.items || [];
        const enrolments = enrolmentPage.items || [];
        const payments = paymentPage.items || [];

        const byCourse = courses
            .map((course) => {
                const scoped = enrolments.filter((enrolment) => enrolment.course_id === course.id);
                return {
                    id: course.id,
                    title: course.title,
                    instructor_name: course.instructor_name,
                    learners: scoped.length,
                    completed: scoped.filter((enrolment) => enrolment.status === "completed").length,
                    rating: course.rating || 0,
                };
            })
            .sort((a, b) => b.learners - a.learners)
            .slice(0, 10);

        const monthly = new Map();
        for (const payment of payments) {
            const stamp = payment.created_date ? new Date(payment.created_date) : null;
            if (!stamp || Number.isNaN(stamp.getTime())) continue;
            const key = `${stamp.getUTCFullYear()}-${String(stamp.getUTCMonth() + 1).padStart(2, "0")}`;
            const entry = monthly.get(key) || { month: key, volume: 0, count: 0 };
            entry.count += 1;
            if (payment.status === "successful") entry.volume += toNumber(payment.amount);
            monthly.set(key, entry);
        }

        return {
            totals: {
                users: users.length,
                courses: courses.length,
                enrolments: enrolments.length,
                completed: enrolments.filter((enrolment) => enrolment.status === "completed").length,
                revenue: payments
                    .filter((payment) => payment.status === "successful")
                    .reduce((sum, payment) => sum + toNumber(payment.amount), 0),
            },
            byCourse,
            monthly: [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month)),
        };
    });