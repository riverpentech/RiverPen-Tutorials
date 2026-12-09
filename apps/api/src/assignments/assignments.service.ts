import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import path from 'node:path';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  GradeSubmissionDto,
  SaveAssignmentDto,
  SubmitAssignmentWorkDto,
} from './assignments.dto.js';

function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

@Injectable()
export class AssignmentsService {
  constructor(private readonly database: DatabaseService) {}

  async getMyAssignments(user: AuthenticatedUser) {
    const enrolments = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
    }).all();
    const activeCourseIds = new Set(
      enrolments
        .filter((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED')
        .map((e) => e.courseId),
    );
    if (activeCourseIds.size === 0) {
      return [];
    }

    const [courses, assignments, submissions] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title', 'slug').all(),
      this.database.orm.public.Assignment.where({ status: 'PUBLISHED' })
        .orderBy((a) => a.dueAt.asc())
        .all(),
      this.database.orm.public.AssignmentSubmission.where({
        learnerId: user.id,
      }).all(),
    ]);

    const courseById = new Map(courses.map((c) => [c.id, c]));
    const submissionByAssignment = new Map(
      submissions.map((s) => [s.assignmentId, s]),
    );
    const now = Date.now();

    return assignments
      .filter((a) => activeCourseIds.has(a.courseId))
      .map((assignment) => {
        const submission = submissionByAssignment.get(assignment.id) ?? null;
        return {
          ...assignment,
          allowedFileTypes: parseStringArray(assignment.allowedFileTypes),
          attachments: parseStringArray(assignment.attachments),
          course: courseById.get(assignment.courseId) ?? null,
          submission,
          isOverdue: Boolean(
            assignment.dueAt &&
              assignment.dueAt.getTime() < now &&
              !submission,
          ),
        };
      });
  }

  async getMySubmissions(user: AuthenticatedUser) {
    const submissions = await this.database.orm.public.AssignmentSubmission.where({
      learnerId: user.id,
    })
      .orderBy((s) => s.submittedAt.desc())
      .limit(100)
      .all();

    const assignments = await this.database.orm.public.Assignment.select(
      'id',
      'title',
      'courseId',
      'maxMarks',
    ).all();
    const assignmentById = new Map(assignments.map((a) => [a.id, a]));

    return submissions.map((sub) => ({
      ...sub,
      assignment: assignmentById.get(sub.assignmentId) ?? null,
    }));
  }

  async getCourseAssignments(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseAccess(user, courseId);
    const [assignments, submissions] = await Promise.all([
      this.database.orm.public.Assignment.where({
        courseId,
        status: 'PUBLISHED',
      })
        .orderBy((a) => a.dueAt.asc())
        .all(),
      this.database.orm.public.AssignmentSubmission.where({
        learnerId: user.id,
      }).all(),
    ]);

    const submissionByAssignment = new Map(
      submissions.map((s) => [s.assignmentId, s]),
    );

    return assignments.map((assignment) => {
      const latest = submissionByAssignment.get(assignment.id) ?? null;
      return {
        ...assignment,
        allowedFileTypes: parseStringArray(assignment.allowedFileTypes),
        attachments: parseStringArray(assignment.attachments),
        latest,
        graded: Boolean(latest?.gradedAt),
      };
    });
  }

  async submitAssignment(
    user: AuthenticatedUser,
    assignmentId: string,
    input: SubmitAssignmentWorkDto,
  ) {
    const assignment = await this.database.orm.public.Assignment.where({
      id: assignmentId,
      status: 'PUBLISHED',
    }).first();
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    await this.assertCourseAccess(user, assignment.courseId);

    const allowed = parseStringArray(assignment.allowedFileTypes).map((ext) =>
      ext.toLowerCase().replace(/^\./, ''),
    );
    if (allowed.length > 0) {
      const ext = path.extname(input.fileName).toLowerCase().replace(/^\./, '');
      if (!ext || !allowed.includes(ext)) {
        throw new BadRequestException(
          `Allowed file types: ${allowed.join(', ')}.`,
        );
      }
    }

    const now = new Date();
    const isLate = Boolean(
      assignment.dueAt && now.getTime() > assignment.dueAt.getTime(),
    );
    if (isLate && assignment.latePolicy === 'reject') {
      throw new BadRequestException(
        'The due date for this assignment has passed.',
      );
    }

    const existing =
      await this.database.orm.public.AssignmentSubmission.where({
        assignmentId,
        learnerId: user.id,
      }).first();

    const saved = existing
      ? await this.database.orm.public.AssignmentSubmission.where({
          id: existing.id,
        }).update({
          fileUri: input.fileUri.trim(),
          fileName: input.fileName.trim(),
          attachmentUrl: input.fileUri.trim(),
          note: input.note?.trim() ?? null,
          content: input.note?.trim() ?? null,
          status: 'submitted',
          isLate,
          submittedAt: now,
          grade: null,
          feedback: null,
          gradedBy: null,
          gradedAt: null,
        })
      : await this.database.orm.public.AssignmentSubmission.create({
          assignmentId,
          learnerId: user.id,
          fileUri: input.fileUri.trim(),
          fileName: input.fileName.trim(),
          attachmentUrl: input.fileUri.trim(),
          note: input.note?.trim() || null,
          content: input.note?.trim() || null,
          status: 'submitted',
          isLate,
          submittedAt: now,
        });

    if (assignment.instructorId && assignment.instructorId !== user.id) {
      await this.database.orm.public.Notification.create({
        userId: assignment.instructorId,
        title: 'Assignment submitted',
        body: `${user.fullName} submitted "${assignment.title}".`,
        type: 'ASSIGNMENT_SUBMITTED',
        link: '/instructor/grading',
      });
    }

    return saved;
  }

  async listAssignmentsForCourse(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseOwner(user, courseId);
    const assignments = await this.database.orm.public.Assignment.where({
      courseId,
    })
      .orderBy((a) => a.createdAt.desc())
      .all();

    return Promise.all(
      assignments.map(async (assignment) => {
        const subs =
          await this.database.orm.public.AssignmentSubmission.select(
            'id',
            'gradedAt',
          )
            .where({ assignmentId: assignment.id })
            .all();
        return {
          ...assignment,
          allowedFileTypes: parseStringArray(assignment.allowedFileTypes),
          attachments: parseStringArray(assignment.attachments),
          submissionCount: subs.length,
          gradedCount: subs.filter((s) => Boolean(s.gradedAt)).length,
        };
      }),
    );
  }

  async saveAssignment(
    user: AuthenticatedUser,
    courseId: string,
    input: SaveAssignmentDto,
  ) {
    await this.assertCourseOwner(user, courseId);

    if (input.assignmentId) {
      const existing = await this.database.orm.public.Assignment.where({
        id: input.assignmentId,
        courseId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Assignment not found.');
      }

      return this.database.orm.public.Assignment.where({
        id: existing.id,
      }).update({
        title: input.title.trim(),
        instructions: input.instructions?.trim() ?? existing.instructions,
        description: input.instructions?.trim() ?? existing.description,
        maxMarks: input.maxMarks ?? existing.maxMarks,
        dueAt: input.dueAt ? new Date(input.dueAt) : existing.dueAt,
        allowedFileTypes: input.allowedFileTypes
          ? JSON.stringify(input.allowedFileTypes)
          : existing.allowedFileTypes,
        latePolicy: input.latePolicy ?? existing.latePolicy,
        attachments: input.attachments
          ? JSON.stringify(input.attachments)
          : existing.attachments,
      });
    }

    return this.database.orm.public.Assignment.create({
      courseId,
      instructorId: user.id,
      title: input.title.trim(),
      instructions: input.instructions?.trim() || null,
      description: input.instructions?.trim() || null,
      maxMarks: input.maxMarks ?? 100,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      allowedFileTypes: JSON.stringify(input.allowedFileTypes ?? []),
      latePolicy: input.latePolicy ?? 'accept',
      attachments: JSON.stringify(input.attachments ?? []),
      status: 'DRAFT',
    });
  }

  async publishAssignment(
    user: AuthenticatedUser,
    assignmentId: string,
    publish: boolean,
  ) {
    const assignment = await this.assertAssignmentOwner(user, assignmentId);
    if (publish && !assignment.instructions?.trim() && !assignment.description?.trim()) {
      throw new BadRequestException(
        'Add assignment instructions before publishing.',
      );
    }

    return this.database.orm.public.Assignment.where({
      id: assignment.id,
    }).update({
      status: publish ? 'PUBLISHED' : 'DRAFT',
    });
  }

  async deleteAssignment(user: AuthenticatedUser, assignmentId: string) {
    await this.assertAssignmentOwner(user, assignmentId);
    await this.database.orm.public.AssignmentSubmission.where({
      assignmentId,
    }).delete();
    await this.database.orm.public.Assignment.where({
      id: assignmentId,
    }).delete();
    return { success: true };
  }

  async listSubmissionsForGrading(
    user: AuthenticatedUser,
    courseId?: string,
    status?: string,
  ) {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }

    const courses =
      user.role === 'ADMIN'
        ? await this.database.orm.public.Course.select('id', 'title').all()
        : await this.database.orm.public.Course.select('id', 'title')
            .where({ instructorId: user.id })
            .all();

    const allowedCourseIds = new Set(
      courses
        .filter((c) => !courseId || c.id === courseId)
        .map((c) => c.id),
    );
    if (allowedCourseIds.size === 0) {
      return [];
    }

    const [assignments, submissions, users] = await Promise.all([
      this.database.orm.public.Assignment.all(),
      this.database.orm.public.AssignmentSubmission.orderBy((s) =>
        s.submittedAt.desc(),
      )
        .limit(200)
        .all(),
      this.database.orm.public.User.select('id', 'fullName', 'email').all(),
    ]);

    const assignmentById = new Map(
      assignments
        .filter((a) => allowedCourseIds.has(a.courseId))
        .map((a) => [a.id, a]),
    );
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const userById = new Map(users.map((u) => [u.id, u]));

    return submissions
      .filter((sub) => {
        const assignment = assignmentById.get(sub.assignmentId);
        if (!assignment) return false;
        if (status && status !== 'all' && sub.status !== status) return false;
        return true;
      })
      .map((sub) => {
        const assignment = assignmentById.get(sub.assignmentId)!;
        return {
          ...sub,
          assignment,
          course: courseById.get(assignment.courseId) ?? null,
          learner: userById.get(sub.learnerId) ?? null,
        };
      });
  }

  async gradeSubmission(
    user: AuthenticatedUser,
    submissionId: string,
    input: GradeSubmissionDto,
  ) {
    const submission = await this.database.orm.public.AssignmentSubmission.where({
      id: submissionId,
    }).first();
    if (!submission) {
      throw new NotFoundException('Submission not found.');
    }

    const assignment = await this.assertAssignmentOwner(
      user,
      submission.assignmentId,
    );
    if (input.grade > assignment.maxMarks) {
      throw new BadRequestException(
        `Grade cannot exceed max marks (${assignment.maxMarks}).`,
      );
    }

    const updated = await this.database.orm.public.AssignmentSubmission.where({
      id: submission.id,
    }).update({
      grade: input.grade,
      feedback: input.feedback?.trim() ?? null,
      status: 'graded',
      gradedBy: user.id,
      gradedAt: new Date(),
    });

    await this.database.orm.public.Notification.create({
      userId: submission.learnerId,
      title: 'Assignment graded',
      body: `Your submission for "${assignment.title}" was graded (${input.grade}/${assignment.maxMarks}).`,
      type: 'ASSIGNMENT_GRADED',
      link: '/results',
    });

    return updated;
  }

  private async assertCourseAccess(user: AuthenticatedUser, courseId: string) {
    if (user.role === 'ADMIN') return;
    const course = await this.database.orm.public.Course.select(
      'id',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (course.instructorId === user.id) return;

    const enrolment = await this.database.orm.public.Enrolment.select(
      'id',
      'status',
    )
      .where({ learnerId: user.id, courseId })
      .first();
    if (
      !enrolment ||
      (enrolment.status !== 'ACTIVE' && enrolment.status !== 'COMPLETED')
    ) {
      throw new ForbiddenException('An active enrolment is required.');
    }
  }

  private async assertCourseOwner(user: AuthenticatedUser, courseId: string) {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }
    const course = await this.database.orm.public.Course.where({
      id: courseId,
    }).first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (user.role !== 'ADMIN' && course.instructorId !== user.id) {
      throw new ForbiddenException('You do not own this course.');
    }
    return course;
  }

  private async assertAssignmentOwner(
    user: AuthenticatedUser,
    assignmentId: string,
  ) {
    const assignment = await this.database.orm.public.Assignment.where({
      id: assignmentId,
    }).first();
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }
    await this.assertCourseOwner(user, assignment.courseId);
    return assignment;
  }
}
