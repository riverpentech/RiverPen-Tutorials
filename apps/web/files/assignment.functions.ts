import { z } from "zod";
import {
    assertCourseOwner,
    getActor,
    httpError,
    notifyUser,
    nowIso,
    requireActive,
    requireInstructor,
    toNumber,
} from "";
import { findAccessEnrolment } from "";

// Assignment domain: publishing, submitting and grading. Grading is a human
// decision recorded on the server; learners can only ever read their own result.

async function requireAssignmentOwner(services, assignmentId, actor) {
    const assignment = await services.entities.Assignment.get(assignmentId).catch(() => null);
    if (!assignment) throw httpError("Assignment not found.", 404);
    if (!actor.isAdmin) {
        const course = await services.entities.Course.get(assignment.course_id).catch(() => null);
        assertCourseOwner(course, actor);
    }
    return assignment;
}

export const getCourseAssignments = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const enrolment = await findAccessEnrolment(services, actor.id, data.courseId);
        if (!enrolment) throw httpError("You do not have access to this course.", 403);

        const [assignmentPage, submissionPage] = await Promise.all([
            services.entities.Assignment.filter({ course_id: data.courseId, status: "published" }, { limit: 50 }),
            services.entities.AssignmentSubmission.filter(
                { learner_id: actor.id, course_id: data.courseId },
                { sort: "-created_date", limit: 50 },
            ),
        ]);
        const submissions = submissionPage.items || [];
        return (assignmentPage.items || []).map((assignment) => {
            const mine = submissions.filter((submission) => submission.assignment_id === assignment.id);
            return {
                ...assignment,
                mySubmissions: mine,
                latest: mine[0] || null,
                graded: mine.some((submission) => submission.status === "graded"),
            };
        });
    });

export const submitAssignment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            assignmentId: z.string().min(1),
            file_uri: z.string().min(5).max(600),
            file_name: z.string().min(1).max(200),
            note: z.string().max(2000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireActive(await getActor(services, context.user));

        const assignment = await services.entities.Assignment.get(data.assignmentId).catch(() => null);
        if (!assignment || assignment.status !== "published") throw httpError("This assignment is not open.", 404);

        const enrolment = await findAccessEnrolment(services, actor.id, assignment.course_id);
        if (!enrolment) throw httpError("You must be enrolled to submit this assignment.", 403);

        const extension = (data.file_name.split(".").pop() || "").toLowerCase();
        const allowed = String(assignment.allowed_file_types || "")
            .split(",")
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean);
        if (allowed.length && !allowed.includes(extension)) {
            throw httpError(`Allowed file types: ${allowed.join(", ")}.`, 400);
        }

        const isLate = Boolean(assignment.due_date) && new Date(assignment.due_date) < new Date();
        if (isLate && assignment.late_policy === "reject") {
            throw httpError("The deadline has passed and late submissions are not accepted.", 400);
        }

        const submission = await services.entities.AssignmentSubmission.create({
            assignment_id: assignment.id,
            course_id: assignment.course_id,
            learner_id: actor.id,
            learner_name: actor.full_name,
            enrolment_id: enrolment.id,
            file_uri: data.file_uri,
            file_name: data.file_name,
            note: data.note || "",
            submitted_at: nowIso(),
            is_late: isLate,
            status: "submitted",
        });

        await notifyUser(services, {
            userId: assignment.course_id ? (await services.entities.Course.get(assignment.course_id))?.instructor_id : null,
            title: "New assignment submission",
            body: `${actor.full_name} submitted "${assignment.title}".`,
            type: "assignment_submitted",
            link: `/instructor/grading`,
        });

        return submission;
    });

export const getMyAssignments = createServerFn({ method: "GET" })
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

        const [assignmentPage, submissionPage] = await Promise.all([
            services.entities.Assignment.filter({ course_id: { $in: courseIds }, status: "published" }, { limit: 100 }),
            services.entities.AssignmentSubmission.filter({ learner_id: actor.id }, { sort: "-created_date", limit: 200 }),
        ]);
        const submissions = submissionPage.items || [];

        return (assignmentPage.items || []).map((assignment) => {
            const mine = submissions.filter((submission) => submission.assignment_id === assignment.id);
            return {
                ...assignment,
                mySubmissions: mine,
                latest: mine[0] || null,
                graded: mine.some((submission) => submission.status === "graded"),
                isOverdue: Boolean(assignment.due_date) && new Date(assignment.due_date) < new Date(),
            };
        });
    });

export const getMySubmissions = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .handler(async ({ context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = await getActor(services, context.user);
        const page = await services.entities.AssignmentSubmission.filter(
            { learner_id: actor.id },
            { sort: "-created_date", limit: 100 },
        );
        return page.items || [];
    });

export const listAssignmentsForCourse = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const course = await services.entities.Course.get(data.courseId).catch(() => null);
        assertCourseOwner(course, actor);

        const [assignmentPage, submissionPage] = await Promise.all([
            services.entities.Assignment.filter({ course_id: data.courseId }, { limit: 50 }),
            services.entities.AssignmentSubmission.filter({ course_id: data.courseId }, { limit: 300 }),
        ]);
        const submissions = submissionPage.items || [];
        return (assignmentPage.items || []).map((assignment) => ({
            ...assignment,
            submissionCount: submissions.filter((submission) => submission.assignment_id === assignment.id).length,
            gradedCount: submissions.filter(
                (submission) => submission.assignment_id === assignment.id && submission.status === "graded",
            ).length,
        }));
    });

export const saveAssignment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            courseId: z.string().min(1),
            assignmentId: z.string().optional(),
            title: z.string().min(3).max(160),
            instructions: z.string().max(8000).optional(),
            max_marks: z.number().min(1).max(1000).optional(),
            due_date: z.string().max(40).optional(),
            allowed_file_types: z.string().max(200).optional(),
            late_policy: z.enum(["accept", "reject", "accept_with_note"]).optional(),
            attachments: z.array(z.string().max(600)).max(10).optional(),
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
            instructions: data.instructions || "",
            max_marks: data.max_marks || 100,
            due_date: data.due_date || "",
            allowed_file_types: data.allowed_file_types || "pdf,doc,docx,png,jpg,zip",
            late_policy: data.late_policy || "accept_with_note",
            attachments: data.attachments || [],
        };

        if (data.assignmentId) {
            const existing = await requireAssignmentOwner(services, data.assignmentId, actor);
            return services.entities.Assignment.update(existing.id, payload);
        }
        return services.entities.Assignment.create({ ...payload, status: "draft", created_by_id: actor.id });
    });

export const publishAssignment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ assignmentId: z.string().min(1), publish: z.boolean() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assignment = await requireAssignmentOwner(services, data.assignmentId, actor);
        if (data.publish && !assignment.instructions) {
            throw httpError("Add instructions before publishing the assignment.", 400);
        }
        return services.entities.Assignment.update(assignment.id, { status: data.publish ? "published" : "draft" });
    });

export const deleteAssignment = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(z.object({ assignmentId: z.string().min(1) }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));
        const assignment = await requireAssignmentOwner(services, data.assignmentId, actor);
        await services.entities.AssignmentSubmission.deleteMany({ assignment_id: assignment.id });
        await services.entities.Assignment.delete(assignment.id);
        return { success: true };
    });

export const listSubmissionsForGrading = createServerFn({ method: "GET" })
    .middleware([requireUser])
    .validator(z.object({ courseId: z.string().max(80).optional(), status: z.string().max(30).optional() }))
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));

        const coursePage = await services.entities.Course.filter({ instructor_id: actor.id }, { limit: 100 });
        const courses = coursePage.items || [];
        const courseIds = data.courseId
            ? courses.filter((course) => course.id === data.courseId).map((course) => course.id)
            : courses.map((course) => course.id);
        if (!courseIds.length) return [];

        const query = { course_id: { $in: courseIds } };
        if (data.status && data.status !== "all") query.status = data.status;
        const [submissionPage, assignmentPage] = await Promise.all([
            services.entities.AssignmentSubmission.filter(query, { sort: "-submitted_at", limit: 100 }),
            services.entities.Assignment.filter({ course_id: { $in: courseIds } }, { limit: 100 }),
        ]);
        const byId = new Map((assignmentPage.items || []).map((assignment) => [assignment.id, assignment]));
        return (submissionPage.items || []).map((submission) => ({
            ...submission,
            assignment: byId.get(submission.assignment_id) || null,
        }));
    });

export const gradeSubmission = createServerFn({ method: "POST" })
    .middleware([requireUser])
    .validator(
        z.object({
            submissionId: z.string().min(1),
            grade: z.number().min(0).max(1000),
            feedback: z.string().max(4000).optional(),
        }),
    )
    .handler(async ({ data, context }) => {
        const base44 = context.getBase44();
        const services = base44.asServiceRole;
        const actor = requireInstructor(await getActor(services, context.user));

        const submission = await services.entities.AssignmentSubmission.get(data.submissionId).catch(() => null);
        if (!submission) throw httpError("Submission not found.", 404);
        const assignment = await requireAssignmentOwner(services, submission.assignment_id, actor);
        if (data.grade > toNumber(assignment.max_marks, 100)) {
            throw httpError(`The grade cannot exceed the maximum of ${assignment.max_marks}.`, 400);
        }

        const updated = await services.entities.AssignmentSubmission.update(submission.id, {
            grade: data.grade,
            feedback: data.feedback || "",
            status: "graded",
            graded_by: actor.id,
            graded_at: nowIso(),
        });

        await notifyUser(services, {
            userId: submission.learner_id,
            title: "Assignment graded",
            body: `"${assignment.title}" was graded: ${data.grade}/${assignment.max_marks}.`,
            type: "assignment_graded",
            link: "/assignments",
        });

        return updated;
    });