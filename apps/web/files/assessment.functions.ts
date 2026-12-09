import { z } from "zod";
import {
    assertCourseOwner,
    audit,
    getActor,
    httpError,
    notifyUser,
    nowIso,
    requireActive,
    requireInstructor,
    toNumber,
} from "";
import { findAccessEnrolment } from "";

// Assessment engine. Answer keys never leave the server before submission, and
// marks, pass/fail decisions and attempt limits are all decided here.

const CHOICE_TYPES = ["single_choice", "multiple_select", "true_false"];

function normalise(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value === undefined || value === null || value === "") return [];
    return [value];
}

function gradeQuestion(question, answer) {
    const correct = asArray(question.correct_answers).map(normalise).filter(Boolean);
    const given = asArray(answer).map(normalise).filter(Boolean);
    if (!correct.length) return false;
    if (CHOICE_TYPES.includes(question.type)) {
        if (question.type === "multiple_select") {
            if (given.length !== correct.length) return false;
            const sortedGiven = [...given].sort();
            const sortedCorrect = [...correct].sort();
            return sortedGiven.every((value, index) => value === sortedCorrect[index]);
        }
        return correct.includes(given[0]);
    }
    return given.length > 0 && correct.includes(given.join(" ")) || correct.includes(given[0]);
}

function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

async function requireAssessmentOwner(services, assessmentId, actor) {
    const assessment = await services.entities.Assessment.get(assessmentId).catch(() => null);
    if (!assessment) throw httpError("Assessment not found.", 404);
    if (!actor.isAdmin) {
        const course = await services.entities.Course.get(assessment.course_id).catch(() => null);
        assertCourseOwner(course, actor);
    }
    return assessment;
}

export const getCourseAssessments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const enrolment = await findAccessEnrolment(services, actor.id, data.courseId);
        if (!enrolment) throw httpError("You do not have access to this course.", 403);

        const [assessmentPage, attemptPage] = await Promise.all([
            services.entities.Assessment.filter({ course_id: data.courseId, status: "published" }, { limit: 50 }),
            services.entities.AssessmentAttempt.filter(
                { learner_id: actor.id, course_id: data.courseId },
                { sort: "-created_date", limit: 100 },
            ),
        ]);
        const attempts = attemptPage.items || [];

        return (assessmentPage.items || []).map((assessment) => {
            const mine = attempts.filter((attempt) => attempt.assessment_id === assessment.id);
            const graded = mine.filter((attempt) => attempt.status !== "in_progress");
            const best = graded.reduce((top, attempt) => Math.max(top, toNumber(attempt.percentage)), 0);
            return {
                ...assessment,
                attemptsUsed: mine.length,
                attemptsRemaining: Math.max(0, toNumber(assessment.max_attempts, 1) - mine.length),
                bestPercentage: best,
                passed: graded.some((attempt) => attempt.passed),
                inProgressAttemptId: mine.find((attempt) => attempt.status === "in_progress")?.id || null,
            };
        });
    });

export const startAssessmentAttempt = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ assessmentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const assessment = await services.entities.Assessment.get(data.assessmentId).catch(() => null);
        if (!assessment || assessment.status !== "published") throw httpError("This assessment is not available.", 404);

        const enrolment = await findAccessEnrolment(services, actor.id, assessment.course_id);
        if (!enrolment) throw httpError("Enrol in the course before taking its assessments.", 403);

        const now = new Date();
        if (assessment.available_from && new Date(assessment.available_from) > now) {
            throw httpError("This assessment is not open yet.", 400);
        }
        if (assessment.available_until && new Date(assessment.available_until) < now) {
            throw httpError("The assessment window has closed.", 400);
        }

        const mine = await services.entities.AssessmentAttempt.filter(
            { assessment_id: assessment.id, learner_id: actor.id },
            { sort: "-created_date", limit: 50 },
        );
        const attempts = mine.items || [];
        const open = attempts.find((attempt) => attempt.status === "in_progress");
        if (open) return { attemptId: open.id, resumed: true };

        const maxAttempts = Math.max(1, toNumber(assessment.max_attempts, 1));
        if (attempts.length >= maxAttempts) throw httpError("You have used all attempts for this assessment.", 400);

        const questionPage = await services.entities.Question.filter(
            { assessment_id: assessment.id },
            { sort: "position", limit: 200 },
        );
        const questions = questionPage.items || [];
        if (!questions.length) throw httpError("This assessment has no questions yet.", 400);

        const ordered = assessment.randomize_questions ? shuffle(questions) : questions;
        const attempt = await services.entities.AssessmentAttempt.create({
            assessment_id: assessment.id,
            course_id: assessment.course_id,
            learner_id: actor.id,
            enrolment_id: enrolment.id,
            attempt_number: attempts.length + 1,
            status: "in_progress",
            started_at: nowIso(),
            question_ids: ordered.map((question) => question.id),
            answers: [],
            score: 0,
            max_score: ordered.reduce((total, question) => total + toNumber(question.marks, 1), 0),
            percentage: 0,
            passed: false,
        });
        return { attemptId: attempt.id, resumed: false };
    });

export const getAttemptPaper = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ attemptId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);

        const attempt = await services.entities.AssessmentAttempt.get(data.attemptId).catch(() => null);
        if (!attempt) throw httpError("Attempt not found.", 404);
        if (attempt.learner_id !== actor.id) throw httpError("This attempt belongs to another learner.", 403);

        const assessment = await services.entities.Assessment.get(attempt.assessment_id);
        const questionPage = await services.entities.Question.filter(
            { assessment_id: assessment.id },
            { sort: "position", limit: 200 },
        );
        const byId = new Map((questionPage.items || []).map((question) => [question.id, question]));
        const ordered = (attempt.question_ids || []).map((id) => byId.get(id)).filter(Boolean);

        const deadline = assessment.time_limit_minutes
            ? new Date(new Date(attempt.started_at).getTime() + toNumber(assessment.time_limit_minutes) * 60000).toISOString()
            : null;

        return {
            attempt: {
                id: attempt.id,
                status: attempt.status,
                startedAt: attempt.started_at,
                answers: attempt.answers || [],
                score: attempt.score,
                maxScore: attempt.max_score,
                percentage: attempt.percentage,
                passed: attempt.passed,
                review: attempt.review || [],
            },
            assessment: {
                id: assessment.id,
                title: assessment.title,
                type: assessment.type,
                instructions: assessment.instructions || "",
                pass_mark: assessment.pass_mark,
                timeLimitMinutes: toNumber(assessment.time_limit_minutes),
                randomizeOptions: Boolean(assessment.randomize_options),
                showResultsImmediately: assessment.show_results_immediately !== false,
                totalMarks: ordered.reduce((total, question) => total + toNumber(question.marks, 1), 0),
            },
            deadline,
            questions: ordered.map((question) => ({
                id: question.id,
                text: question.question_text,
                type: question.type,
                marks: toNumber(question.marks, 1),
                imageUrl: question.image_url || "",
                options: assessment.randomize_options && CHOICE_TYPES.includes(question.type)
                    ? shuffle(question.options || [])
                    : question.options || [],
            })),
        };
    });

export const submitAssessmentAttempt = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            attemptId: z.string().min(1),
            answers: z
                .array(z.object({ question_id: z.string().min(1), answer: z.any() }))
                .max(200),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const attempt = await services.entities.AssessmentAttempt.get(data.attemptId).catch(() => null);
        if (!attempt) throw httpError("Attempt not found.", 404);
        if (attempt.learner_id !== actor.id) throw httpError("This attempt belongs to another learner.", 403);
        if (attempt.status !== "in_progress") throw httpError("This attempt has already been submitted.", 400);

        const assessment = await services.entities.Assessment.get(attempt.assessment_id);
        if (assessment.time_limit_minutes) {
            const limit = new Date(attempt.started_at).getTime() + toNumber(assessment.time_limit_minutes) * 60000;
            if (Date.now() > limit + 60000) {
                await services.entities.AssessmentAttempt.update(attempt.id, { status: "expired", submitted_at: nowIso() });
                throw httpError("The time limit for this attempt has passed.", 400);
            }
        }

        const questionPage = await services.entities.Question.filter(
            { assessment_id: assessment.id },
            { sort: "position", limit: 200 },
        );
        const byId = new Map((questionPage.items || []).map((question) => [question.id, question]));
        const answerMap = new Map(data.answers.map((entry) => [entry.question_id, entry.answer]));
        const includeAnswersKeys = assessment.show_results_immediately !== false;

        let score = 0;
        let maxScore = 0;
        const review = [];

        for (const questionId of attempt.question_ids || []) {
            const question = byId.get(questionId);
            if (!question) continue;
            const given = answerMap.get(questionId);
            const isCorrect = gradeQuestion(question, given);
            const marks = toNumber(question.marks, 1);
            maxScore += marks;
            if (isCorrect) score += marks;
            review.push({
                question_id: questionId,
                correct: isCorrect,
                awarded: isCorrect ? marks : 0,
                marks,
                ...(includeAnswersKeys ? { correct_answers: question.correct_answers || [], explanation: question.explanation || "" } : {}),
            });
        }

        const percentage = maxScore ? Math.round((score / maxScore) * 100) : 0;
        const passed = percentage >= toNumber(assessment.pass_mark, 50);

        const updated = await services.entities.AssessmentAttempt.update(attempt.id, {
            status: "graded",
            submitted_at: nowIso(),
            answers: data.answers,
            score,
            max_score: maxScore,
            percentage,
            passed,
            review,
        });

        await notifyUser(services, {
            userId: actor.id,
            title: `${assessment.title} marked`,
            body: `You scored ${percentage}% (${passed ? "passed" : "not yet passing"}).`,
            type: "assessment_result",
            link: `/results`,
        });
        await audit(services, {
            actor,
            action: "assessment.graded",
            entityType: "AssessmentAttempt",
            entityId: attempt.id,
            summary: `Scored ${percentage}% on "${assessment.title}"`,
            details: { score, maxScore, passed },
        });

        return {
            score,
            maxScore,
            percentage,
            passed,
            review: includeAnswersKeys ? review : [],
            showResultsImmediately: includeAnswersKeys,
        };
    });

export const listAssessmentsForCourse = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        assertCourseOwner(course, actor);

        const [assessmentPage, questionPage] = await Promise.all([
            services.entities.Assessment.filter({ course_id: data.courseId }, { sort: "created_date", limit: 50 }),
            services.entities.Question.filter({ course_id: data.courseId }, { limit: 500 }),
        ]);
        const questions = questionPage.items || [];
        return (assessmentPage.items || []).map((assessment) => ({
            ...assessment,
            questionCount: questions.filter((question) => question.assessment_id === assessment.id).length,
        }));
    });

export const saveAssessment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            assessmentId: z.string().optional(),
            title: z.string().min(3).max(160),
            type: z.enum(["quiz", "exam"]),
            instructions: z.string().max(4000).optional(),
            time_limit_minutes: z.number().min(0).max(600).optional(),
            max_attempts: z.number().min(1).max(10).optional(),
            pass_mark: z.number().min(0).max(100).optional(),
            randomize_questions: z.boolean().optional(),
            randomize_options: z.boolean().optional(),
            show_results_immediately: z.boolean().optional(),
            available_from: z.string().max(40).optional(),
            available_until: z.string().max(40).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        assertCourseOwner(course, actor);

        const payload = {
            course_id: course.id,
            course_title: course.title,
            title: data.title,
            type: data.type,
            instructions: data.instructions || "",
            time_limit_minutes: data.time_limit_minutes || 0,
            max_attempts: data.max_attempts || 1,
            pass_mark: data.pass_mark ?? 50,
            randomize_questions: Boolean(data.randomize_questions),
            randomize_options: Boolean(data.randomize_options),
            show_results_immediately: data.show_results_immediately !== false,
            available_from: data.available_from || "",
            available_until: data.available_until || "",
        };

        if (data.assessmentId) {
            const existing = await requireAssessmentOwner(services, data.assessmentId, actor);
            return services.entities.Assessment.update(existing.id, payload);
        }
        return services.entities.Assessment.create({ ...payload, status: "draft", total_marks: 0, created_by_id: actor.id });
    });

export const publishAssessment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ assessmentId: z.string().min(1), publish: z.boolean() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assessment = await requireAssessmentOwner(services, data.assessmentId, actor);

        if (data.publish) {
            const questionPage = await services.entities.Question.filter(
                { assessment_id: assessment.id },
                { sort: "position", limit: 200 },
            );
            if (!(questionPage.items || []).length) throw httpError("Add at least one question before publishing.", 400);
            const total = (questionPage.items || []).reduce((sum, question) => sum + toNumber(question.marks, 1), 0);
            return services.entities.Assessment.update(assessment.id, { status: "published", total_marks: total });
        }
        return services.entities.Assessment.update(assessment.id, { status: "draft" });
    });

export const deleteAssessment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ assessmentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assessment = await requireAssessmentOwner(services, data.assessmentId, actor);
        const attempts = await services.entities.AssessmentAttempt.count({ assessment_id: assessment.id });
        if (attempts > 0) throw httpError("Learners have attempted this assessment, so it cannot be deleted.", 400);
        await services.entities.Question.deleteMany({ assessment_id: assessment.id });
        await services.entities.Assessment.delete(assessment.id);
        return { success: true };
    });

export const listQuestions = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ assessmentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assessment = await requireAssessmentOwner(services, data.assessmentId, actor);
        const page = await services.entities.Question.filter(
            { assessment_id: assessment.id },
            { sort: "position", limit: 200 },
        );
        return { assessment, questions: page.items || [] };
    });

export const saveQuestion = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            assessmentId: z.string().min(1),
            questionId: z.string().optional(),
            question_text: z.string().min(3).max(2000),
            type: z.enum(["single_choice", "multiple_select", "true_false", "short_answer", "fill_blank"]),
            options: z.array(z.string().max(400)).max(10).optional(),
            correct_answers: z.array(z.string().max(400)).min(1).max(10),
            marks: z.number().min(1).max(100).optional(),
            explanation: z.string().max(2000).optional(),
            image_url: z.string().max(800).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assessment = await requireAssessmentOwner(services, data.assessmentId, actor);

        const payload = {
            assessment_id: assessment.id,
            course_id: assessment.course_id,
            question_text: data.question_text,
            type: data.type,
            options: data.type === "true_false" ? ["True", "False"] : data.options || [],
            correct_answers: data.correct_answers,
            marks: data.marks || 1,
            explanation: data.explanation || "",
            image_url: data.image_url || "",
        };

        if (data.questionId) {
            const updated = await services.entities.Question.update(data.questionId, payload);
            await refreshAssessmentTotal(services, assessment.id);
            return updated;
        }
        const count = await services.entities.Question.count({ assessment_id: assessment.id });
        const created = await services.entities.Question.create({ ...payload, position: count, created_by_id: actor.id });
        await refreshAssessmentTotal(services, assessment.id);
        return created;
    });

async function refreshAssessmentTotal(services, assessmentId) {
    const page = await services.entities.Question.filter({ assessment_id: assessmentId }, { limit: 200 });
    const total = (page.items || []).reduce((sum, question) => sum + toNumber(question.marks, 1), 0);
    await services.entities.Assessment.update(assessmentId, { total_marks: total });
}

export const deleteQuestion = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ questionId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const question = await services.entities.Question.get(data.questionId).catch(() => null);
        if (!question) throw httpError("Question not found.", 404);
        const assessment = await requireAssessmentOwner(services, question.assessment_id, actor);
        await services.entities.Question.delete(question.id);
        await refreshAssessmentTotal(services, assessment.id);
        return { success: true };
    });

export const listCourseAttempts = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        assertCourseOwner(course, actor);
        const page = await services.entities.AssessmentAttempt.filter(
            { course_id: data.courseId },
            { sort: "-created_date", limit: 100 },
        );
        return page.items || [];
    });

export const getMyAssessments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);

        const enrolmentPage = await services.entities.Enrolment.filter(
            { learner_id: actor.id, status: { $in: ["active", "completed"] } },
            { limit: 100 },
        );
        const courseIds = [...new Set((enrolmentPage.items || []).map((enrolment) => enrolment.course_id))];
        if (!courseIds.length) return [];

        const [assessmentPage, attemptPage] = await Promise.all([
            services.entities.Assessment.filter({ course_id: { $in: courseIds }, status: "published" }, { limit: 100 }),
            services.entities.AssessmentAttempt.filter({ learner_id: actor.id }, { sort: "-created_date", limit: 200 }),
        ]);
        const attempts = attemptPage.items || [];

        return (assessmentPage.items || []).map((assessment) => {
            const mine = attempts.filter((attempt) => attempt.assessment_id === assessment.id);
            const graded = mine.filter((attempt) => attempt.status !== "in_progress");
            return {
                id: assessment.id,
                title: assessment.title,
                type: assessment.type,
                course_id: assessment.course_id,
                course_title: assessment.course_title,
                pass_mark: assessment.pass_mark,
                time_limit_minutes: assessment.time_limit_minutes,
                max_attempts: assessment.max_attempts,
                available_until: assessment.available_until,
                attemptsUsed: mine.length,
                bestPercentage: graded.reduce((top, attempt) => Math.max(top, toNumber(attempt.percentage)), 0),
                passed: graded.some((attempt) => attempt.passed),
                inProgressAttemptId: mine.find((attempt) => attempt.status === "in_progress")?.id || null,
            };
        });
    });