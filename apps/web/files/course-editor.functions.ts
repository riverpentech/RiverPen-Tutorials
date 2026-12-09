import { z } from "zod";
import {
    assertCourseOwner,
    audit,
    getActor,
    httpError,
    notifyAdmins,
    nowIso,
    requireInstructor,
    slugify,
    toNumber,
} from "";

// Instructor-authored course content. Every write is re-checked on the server:
// the client can never publish a course, change an owner, or edit someone
// else's curriculum.

const courseFields = z.object({
    title: z.string().min(6).max(140),
    short_description: z.string().max(400).optional(),
    description: z.string().max(12000).optional(),
    category_id: z.string().max(80).optional(),
    category_name: z.string().max(120).optional(),
    subcategory: z.string().max(120).optional(),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    language: z.string().max(40).optional(),
    objectives: z.array(z.string().max(300)).max(20).optional(),
    prerequisites: z.string().max(2000).optional(),
    target_audience: z.string().max(2000).optional(),
    estimated_duration: z.number().min(0).max(100000).optional(),
    price: z.number().min(0).max(1000000).optional(),
    currency: z.string().max(6).optional(),
    thumbnail_url: z.string().max(600).optional(),
});

async function loadOwnedCourse(services, courseId, actor) {
    let course = null;
    try {
        course = await services.entities.Course.get(courseId);
    } catch {
        course = null;
    }
    return assertCourseOwner(course, actor);
}

async function uniqueSlug(services, title, ignoreId) {
    const base = slugify(title) || "course";
    let candidate = base;
    for (let attempt = 0; attempt < 40; attempt += 1) {
        const existing = await services.entities.Course.filter({ slug: candidate }, { limit: 1 });
        const hit = existing.items?.[0];
        if (!hit || hit.id === ignoreId) return candidate;
        candidate = `${base}-${attempt + 2}`;
    }
    return `${base}-${Date.now().toString(36)}`;
}

async function syncCourseStats(services, courseId) {
    const lessons = await services.entities.Lesson.filter({ course_id: courseId }, { limit: 500 });
    const items = lessons.items || [];
    const duration = items.reduce((total, lesson) => total + toNumber(lesson.duration_minutes), 0);
    await services.entities.Course.update(courseId, {
        lesson_count: items.length,
        estimated_duration: duration || undefined,
    });
}

export const getMyCourses = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const page = await services.entities.Course.filter({ instructor_id: actor.id }, { sort: "-updated_date", limit: 100 });
        return page.items || [];
    });

export const getInstructorDashboard = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));

        const [coursesPage, enrolmentsPage, submissionsPage] = await Promise.all([
            services.entities.Course.filter({ instructor_id: actor.id }, { sort: "-updated_date", limit: 100 }),
            services.entities.Enrolment.filter({ instructor_id: actor.id }, { limit: 200 }),
            services.entities.AssignmentSubmission.filter({ course_id: { $exists: true } }, { limit: 1 }),
        ]);

        const courses = coursesPage.items || [];
        const enrolments = enrolmentsPage.items || [];
        const courseIds = new Set(courses.map((course) => course.id));
        const ownEnrolments = enrolments.filter((enrolment) => courseIds.has(enrolment.course_id));

        let pendingGrading = 0;
        try {
            const subs = await services.entities.AssignmentSubmission.filter(
                { course_id: { $in: [...courseIds] }, status: "submitted" },
                { limit: 200 },
            );
            pendingGrading = (subs.items || []).length;
        } catch {
            pendingGrading = 0;
        }

        return {
            courses,
            stats: {
                totalCourses: courses.length,
                published: courses.filter((course) => course.status === "published").length,
                pendingReview: courses.filter((course) => ["submitted", "under_review", "approved"].includes(course.status)).length,
                learners: new Set(ownEnrolments.map((enrolment) => enrolment.learner_id)).size,
                completions: ownEnrolments.filter((enrolment) => enrolment.status === "completed").length,
                pendingGrading,
            },
        };
    });

export const createCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(courseFields)
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const slug = await uniqueSlug(services, data.title);

        const course = await services.entities.Course.create({
            ...data,
            slug,
            instructor_id: actor.id,
            instructor_name: actor.full_name,
            status: "draft",
            rating: 0,
            review_count: 0,
            enrolment_count: 0,
            lesson_count: 0,
            currency: data.currency || "KES",
            language: data.language || "English",
        });
        await audit(services, {
            actor,
            action: "course.created",
            entityType: "Course",
            entityId: course.id,
            summary: `Created course "${course.title}"`,
        });
        return course;
    });

export const updateCourseDetails = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(courseFields.partial().extend({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const { courseId, ...patch } = data;
        const course = await loadOwnedCourse(services, courseId, actor);

        if (["suspended", "archived"].includes(course.status)) {
            throw httpError("This course is locked. Contact an administrator.", 400);
        }
        if (patch.title && patch.title !== course.title) {
            patch.slug = await uniqueSlug(services, patch.title, courseId);
        }
        if (typeof patch.price === "number" && patch.price < 0) throw httpError("Price cannot be negative.", 400);

        const updated = await services.entities.Course.update(courseId, patch);
        await audit(services, {
            actor,
            action: "course.updated",
            entityType: "Course",
            entityId: courseId,
            summary: `Updated course "${updated.title}"`,
            details: { fields: Object.keys(patch) },
        });
        return updated;
    });

export const submitCourseForReview = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);

        if (!["draft", "rejected"].includes(course.status)) {
            throw httpError("Only draft or rejected courses can be submitted for review.", 400);
        }
        const sections = await services.entities.CourseSection.filter({ course_id: course.id }, { limit: 60 });
        const lessons = await services.entities.Lesson.filter({ course_id: course.id }, { limit: 500 });
        if (!(sections.items || []).length) throw httpError("Add at least one section before submitting.", 400);
        if (!(lessons.items || []).length) throw httpError("Add at least one lesson before submitting.", 400);
        if (!course.short_description) throw httpError("Add a short description before submitting.", 400);

        const updated = await services.entities.Course.update(course.id, {
            status: "submitted",
            submitted_at: nowIso(),
        });
        await notifyAdmins(services, {
            title: "Course awaiting review",
            body: `${actor.full_name} submitted "${course.title}" for review.`,
            type: "course_submitted",
            link: "/admin/courses",
        });
        await audit(services, {
            actor,
            action: "course.submitted",
            entityType: "Course",
            entityId: course.id,
            summary: `Submitted "${course.title}" for review`,
        });
        return updated;
    });

export const publishCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);

        if (course.status !== "approved" && !actor.isAdmin) {
            throw httpError("An administrator must approve this course before it can be published.", 400);
        }
        const updated = await services.entities.Course.update(course.id, {
            status: "published",
            published_at: course.published_at || nowIso(),
        });
        await audit(services, {
            actor,
            action: "course.published",
            entityType: "Course",
            entityId: course.id,
            summary: `Published "${course.title}"`,
        });
        return updated;
    });

export const archiveCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);
        const updated = await services.entities.Course.update(course.id, { status: "archived" });
        await audit(services, {
            actor,
            action: "course.archived",
            entityType: "Course",
            entityId: course.id,
            summary: `Archived "${course.title}"`,
        });
        return updated;
    });

export const getCourseForEditor = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);

        const [sectionPage, lessonPage] = await Promise.all([
            services.entities.CourseSection.filter({ course_id: course.id }, { sort: "position", limit: 60 }),
            services.entities.Lesson.filter({ course_id: course.id }, { sort: "position", limit: 500 }),
        ]);
        const lessons = lessonPage.items || [];
        return {
            course,
            sections: (sectionPage.items || []).map((section) => ({
                ...section,
                lessons: lessons.filter((lesson) => lesson.section_id === section.id),
            })),
        };
    });

export const saveSection = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            sectionId: z.string().optional(),
            title: z.string().min(2).max(160),
            description: z.string().max(600).optional(),
            position: z.number().min(0).max(200).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);

        if (data.sectionId) {
            const existing = await services.entities.CourseSection.get(data.sectionId);
            if (existing.course_id !== course.id) throw httpError("Section not found in this course.", 404);
            return services.entities.CourseSection.update(data.sectionId, {
                title: data.title,
                description: data.description || "",
                position: data.position ?? existing.position ?? 0,
            });
        }
        const count = await services.entities.CourseSection.count({ course_id: course.id });
        return services.entities.CourseSection.create({
            course_id: course.id,
            title: data.title,
            description: data.description || "",
            position: data.position ?? count,
            created_by_id: actor.id,
        });
    });

export const deleteSection = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1), sectionId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);
        const section = await services.entities.CourseSection.get(data.sectionId);
        if (section.course_id !== course.id) throw httpError("Section not found in this course.", 404);

        await services.entities.Lesson.deleteMany({ course_id: course.id, section_id: data.sectionId });
        await services.entities.CourseSection.delete(data.sectionId);
        await syncCourseStats(services, course.id);
        return { success: true };
    });

export const saveLesson = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            sectionId: z.string().min(1),
            lessonId: z.string().optional(),
            title: z.string().min(2).max(160),
            type: z.enum(["video", "text", "pdf", "audio", "image", "link", "presentation"]),
            content: z.string().max(40000).optional(),
            media_url: z.string().max(1200).optional(),
            external_url: z.string().max(1200).optional(),
            duration_minutes: z.number().min(0).max(2000).optional(),
            is_free_preview: z.boolean().optional(),
            is_mandatory: z.boolean().optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);
        const section = await services.entities.CourseSection.get(data.sectionId);
        if (section.course_id !== course.id) throw httpError("Section not found in this course.", 404);

        const payload = {
            course_id: course.id,
            section_id: data.sectionId,
            title: data.title,
            type: data.type,
            content: data.content || "",
            media_url: data.media_url || "",
            external_url: data.external_url || "",
            duration_minutes: data.duration_minutes || 0,
            is_free_preview: Boolean(data.is_free_preview),
            is_mandatory: data.is_mandatory !== false,
        };

        if (data.lessonId) {
            const existing = await services.entities.Lesson.get(data.lessonId);
            if (existing.section_id !== data.sectionId) throw httpError("Lesson not found in this section.", 404);
            const updated = await services.entities.Lesson.update(data.lessonId, payload);
            await syncCourseStats(services, course.id);
            return updated;
        }

        const count = await services.entities.Lesson.count({ section_id: data.sectionId });
        const created = await services.entities.Lesson.create({ ...payload, position: count, created_by_id: actor.id });
        await syncCourseStats(services, course.id);
        return created;
    });

export const deleteLesson = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1), lessonId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);
        const lesson = await services.entities.Lesson.get(data.lessonId);
        if (lesson.course_id !== course.id) throw httpError("Lesson not found in this course.", 404);
        await services.entities.Lesson.delete(data.lessonId);
        await syncCourseStats(services, course.id);
        return { success: true };
    });

export const deleteCourse = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await loadOwnedCourse(services, data.courseId, actor);
        if (course.status !== "draft") throw httpError("Only draft courses can be deleted.", 400);

        await services.entities.Lesson.deleteMany({ course_id: course.id });
        await services.entities.CourseSection.deleteMany({ course_id: course.id });
        await services.entities.Course.delete(course.id);
        await audit(services, {
            actor,
            action: "course.deleted",
            entityType: "Course",
            entityId: course.id,
            summary: `Deleted draft "${course.title}"`,
        });
        return { success: true };
    });