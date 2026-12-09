import { z } from "zod";
import {
    audit,
    getActor,
    httpError,
    notifyUser,
    nowIso,
    requireActive,
    toNumber,
} from "";
import { ACCESS_STATUSES, findAccessEnrolment } from "";

// Learning domain: the course player, lesson completion and progress persistence.
// Reads are served from the enrolment record so a learner can never reach a
// lesson of a course they are not entitled to.

async function loadCurriculum(services, courseId) {
    const [sectionPage, lessonPage] = await Promise.all([
        services.entities.CourseSection.filter({ course_id: courseId }, { sort: "position", limit: 60 }),
        services.entities.Lesson.filter({ course_id: courseId }, { sort: "position", limit: 500 }),
    ]);
    const lessons = lessonPage.items || [];
    return {
        lessons,
        sections: (sectionPage.items || []).map((section) => ({
            id: section.id,
            title: section.title,
            lessons: lessons.filter((lesson) => lesson.section_id === section.id),
        })),
    };
}

async function resolveAccess(services, actor, courseId) {
    const course = await services.entities.Course.get(courseId).catch(() => null);
    if (!course) throw httpError("Course not found.", 404);
    const enrolment = await findAccessEnrolment(services, actor.id, courseId);
    const isOwner = course.instructor_id === actor.id;
    if (!enrolment && !isOwner && !actor.isAdmin) {
        throw httpError("You do not have access to this course.", 403);
    }
    return { course, enrolment, preview: !enrolment };
}

async function progressMap(services, learnerId, courseId) {
    const page = await services.entities.LessonProgress.filter(
        { learner_id: learnerId, course_id: courseId },
        { limit: 500 },
    );
    const map = new Map();
    for (const record of page.items || []) map.set(record.lesson_id, record);
    return map;
}

export const getLearningSession = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1), lessonId: z.string().max(80).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));
        const { course, enrolment, preview } = await resolveAccess(services, actor, data.courseId);
        const { sections, lessons } = await loadCurriculum(services, course.id);
        const progress = await progressMap(services, actor.id, course.id);

        const target =
            lessons.find((lesson) => lesson.id === data.lessonId) ||
            lessons.find((lesson) => lesson.id === enrolment?.last_lesson_id) ||
            lessons[0] ||
            null;

        const resources = target
            ? (await services.entities.LearningResource.filter({ lesson_id: target.id }, { limit: 30 })).items || []
            : [];

        // Lesson media lives in private storage: sign it for this learner only.
        let signedMediaUrl = target?.media_url || "";
        if (signedMediaUrl && !/^https?:\/\//i.test(signedMediaUrl)) {
            try {
                const signed = await services.integrations.Core.CreateFileSignedUrl({
                    file_uri: signedMediaUrl,
                    expires_in: 3600,
                });
                signedMediaUrl = signed?.signed_url || "";
            } catch {
                signedMediaUrl = "";
            }
        }

        const mandatory = lessons.filter((lesson) => lesson.is_mandatory !== false);
        const completedCount = mandatory.filter((lesson) => progress.get(lesson.id)?.completed).length;
        const percent = mandatory.length ? Math.round((completedCount / mandatory.length) * 100) : 0;

        const assessmentPage = await services.entities.Assessment.filter(
            { course_id: course.id, status: "published" },
            { limit: 50 },
        );
        const assignmentPage = await services.entities.Assignment.filter(
            { course_id: course.id, status: "published" },
            { limit: 50 },
        );

        if (enrolment && target && enrolment.last_lesson_id !== target.id) {
            await services.entities.Enrolment.update(enrolment.id, {
                last_lesson_id: target.id,
                last_activity_at: nowIso(),
            });
        }

        return {
            preview,
            course: {
                id: course.id,
                title: course.title,
                slug: course.slug,
                instructor_id: course.instructor_id,
                instructor_name: course.instructor_name,
                price: course.price,
                currency: course.currency,
            },
            enrolment,
            sections: sections.map((section) => ({
                id: section.id,
                title: section.title,
                lessons: section.lessons.map((lesson) => ({
                    id: lesson.id,
                    title: lesson.title,
                    type: lesson.type,
                    duration: lesson.duration_minutes || 0,
                    completed: Boolean(progress.get(lesson.id)?.completed),
                })),
            })),
            lesson: target
                ? {
                    id: target.id,
                    title: target.title,
                    type: target.type,
                    content: target.content || "",
                    media_url: signedMediaUrl,
                    external_url: target.external_url || "",
                    duration: target.duration_minutes || 0,
                    completed: Boolean(progress.get(target.id)?.completed),
                    position: target.position || 0,
                    lastPosition: toNumber(progress.get(target.id)?.last_position),
                    resources: resources.map((resource) => ({
                        id: resource.id,
                        title: resource.title,
                        file_uri: resource.file_uri,
                        file_name: resource.file_name || resource.title,
                        file_size: resource.file_size || 0,
                        downloadable: resource.is_downloadable !== false,
                    })),
                }
                : null,
            progress: { percent, completed: completedCount, total: mandatory.length, remaining: mandatory.length - completedCount },
            assessments: assessmentPage.items || [],
            assignments: assignmentPage.items || [],
            nextLessonId: target ? lessons[lessons.findIndex((lesson) => lesson.id === target.id) + 1]?.id || null : null,
            previousLessonId: target ? lessons[lessons.findIndex((lesson) => lesson.id === target.id) - 1]?.id || null : null,
        };
    });

export const setLessonCompletion = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            lessonId: z.string().min(1),
            completed: z.boolean(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));
        const { course, enrolment } = await resolveAccess(services, actor, data.courseId);
        if (!enrolment || !ACCESS_STATUSES.includes(enrolment.status)) {
            throw httpError("Only an enrolled learner can record progress.", 403);
        }

        const lesson = await services.entities.Lesson.get(data.lessonId).catch(() => null);
        if (!lesson || lesson.course_id !== course.id) throw httpError("Lesson not found in this course.", 404);

        const existing = await services.entities.LessonProgress.filter(
            { learner_id: actor.id, lesson_id: lesson.id },
            { limit: 1 },
        );
        const record = existing.items?.[0];

        if (record) {
            await services.entities.LessonProgress.update(record.id, {
                completed: data.completed,
                completed_at: data.completed ? nowIso() : "",
            });
        } else {
            await services.entities.LessonProgress.create({
                enrolment_id: enrolment.id,
                learner_id: actor.id,
                course_id: course.id,
                lesson_id: lesson.id,
                completed: data.completed,
                completed_at: data.completed ? nowIso() : "",
                seconds_watched: 0,
                last_position: 0,
            });
        }

        const { lessons } = await loadCurriculum(services, course.id);
        const progress = await progressMap(services, actor.id, course.id);
        const mandatory = lessons.filter((item) => item.is_mandatory !== false);
        const completedCount = mandatory.filter((item) => progress.get(item.id)?.completed).length;
        const percent = mandatory.length ? Math.round((completedCount / mandatory.length) * 100) : 0;
        const finished = mandatory.length > 0 && completedCount === mandatory.length;

        const updatedEnrolment = await services.entities.Enrolment.update(enrolment.id, {
            progress_percent: percent,
            lessons_completed: completedCount,
            last_lesson_id: lesson.id,
            last_activity_at: nowIso(),
            ...(finished && enrolment.status !== "completed"
                ? { status: "completed", completed_at: nowIso() }
                : {}),
        });

        if (finished && enrolment.status !== "completed") {
            await notifyUser(services, {
                userId: actor.id,
                title: "Course completed",
                body: `You finished every required lesson in "${course.title}".`,
                type: "course_completed",
                link: `/my-courses`,
            });
            await notifyUser(services, {
                userId: course.instructor_id,
                title: "A learner completed your course",
                body: `${actor.full_name} completed "${course.title}".`,
                type: "course_completed",
                link: `/instructor/courses/${course.id}`,
            });
            await audit(services, {
                actor,
                action: "course.completed",
                entityType: "Enrolment",
                entityId: enrolment.id,
                summary: `Completed "${course.title}"`,
            });
        }

        return { progress: { percent, completed: completedCount, total: mandatory.length }, enrolment: updatedEnrolment, finished };
    });

export const saveLessonPosition = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            lessonId: z.string().min(1),
            position: z.number().min(0).max(360000),
            seconds: z.number().min(0).max(360000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const enrolment = await findAccessEnrolment(services, actor.id, data.courseId);
        if (!enrolment) return { saved: false };

        const existing = await services.entities.LessonProgress.filter(
            { learner_id: actor.id, lesson_id: data.lessonId },
            { limit: 1 },
        );
        const record = existing.items?.[0];
        if (record) {
            await services.entities.LessonProgress.update(record.id, {
                last_position: Math.round(data.position),
                seconds_watched: Math.max(toNumber(record.seconds_watched), Math.round(data.seconds ?? data.position)),
            });
        } else {
            await services.entities.LessonProgress.create({
                enrolment_id: enrolment.id,
                learner_id: actor.id,
                course_id: data.courseId,
                lesson_id: data.lessonId,
                completed: false,
                last_position: Math.round(data.position),
                seconds_watched: Math.round(data.seconds ?? data.position),
            });
        }
        await services.entities.Enrolment.update(enrolment.id, {
            last_lesson_id: data.lessonId,
            last_activity_at: nowIso(),
        });
        return { saved: true };
    });

export const getLearnerDashboard = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);

        const enrolmentPage = await services.entities.Enrolment.filter(
            { learner_id: actor.id },
            { sort: "-updated_date", limit: 100 },
        );
        const enrolments = enrolmentPage.items || [];
        const courseIds = [...new Set(enrolments.map((enrolment) => enrolment.course_id))].filter(Boolean);

        let courses = [];
        let assignments = [];
        let attempts = [];
        let notifications = [];
        if (courseIds.length) {
            const [coursePage, assignmentPage, attemptPage, notificationPage] = await Promise.all([
                services.entities.Course.filter({ id: { $in: courseIds } }, { limit: 100 }),
                services.entities.Assignment.filter({ course_id: { $in: courseIds }, status: "published" }, { limit: 40 }),
                services.entities.AssessmentAttempt.filter({ learner_id: actor.id }, { sort: "-created_date", limit: 20 }),
                services.entities.Notification.filter({ user_id: actor.id, read: false }, { sort: "-created_date", limit: 8 }),
            ]);
            courses = coursePage.items || [];
            assignments = assignmentPage.items || [];
            attempts = attemptPage.items || [];
            notifications = notificationPage.items || [];
        }

        const byId = new Map(courses.map((course) => [course.id, course]));
        const active = enrolments.filter((enrolment) => enrolment.status === "active");
        const completed = enrolments.filter((enrolment) => enrolment.status === "completed");
        const continueLearning = [...active]
            .sort((a, b) => new Date(b.last_activity_at || b.updated_date || 0) - new Date(a.last_activity_at || a.updated_date || 0))
            .slice(0, 3)
            .map((enrolment) => ({ ...enrolment, course: byId.get(enrolment.course_id) || null }));

        const now = new Date().toISOString();
        const upcoming = assignments
            .filter((assignment) => assignment.due_date && assignment.due_date >= now)
            .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
            .slice(0, 5);

        return {
            stats: {
                active: active.length,
                completed: completed.length,
                inProgress: active.length,
                averageProgress: active.length
                    ? Math.round(active.reduce((sum, enrolment) => sum + toNumber(enrolment.progress_percent), 0) / active.length)
                    : 0,
                results: attempts.filter((attempt) => attempt.status !== "in_progress").length,
            },
            continueLearning,
            upcoming,
            recentResults: attempts
                .filter((attempt) => attempt.status !== "in_progress")
                .slice(0, 5)
                .map((attempt) => ({ ...attempt, course: byId.get(attempt.course_id) || null })),
            notifications,
        };
    });