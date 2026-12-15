import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  SaveAssessmentDto,
  SaveQuestionDto,
  SubmitAttemptDto,
} from './assessments.dto.js';

function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j]!;
    copy[j] = tmp!;
  }
  return copy;
}

function normalizeText(value: string | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  return (typeof value === 'boolean' ? String(value) : value).trim().toLowerCase();
}

function gradeQuestion(
  type: string,
  correctAnswers: string[],
  rawAnswer: string | string[] | boolean | null | undefined,
): boolean {
  if (type === 'multiple_select') {
    const expected = new Set(correctAnswers.map(normalizeText).filter(Boolean));
    const given = new Set(
      (Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer])
        .map(normalizeText)
        .filter(Boolean),
    );
    if (expected.size === 0 || expected.size !== given.size) return false;
    for (const item of expected) {
      if (!given.has(item)) return false;
    }
    return true;
  }

  const given = normalizeText(
    Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer,
  );
  if (!given) return false;
  return correctAnswers.some((expected) => normalizeText(expected) === given);
}

@Injectable()
export class AssessmentsService {
  constructor(private readonly database: DatabaseService) {}

  async getMyAssessments(user: AuthenticatedUser) {
    const enrolments = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
    }).all();
    const activeEnrolments = enrolments.filter(
      (e) => e.status === 'ACTIVE' || e.status === 'COMPLETED',
    );
    if (activeEnrolments.length === 0) {
      return [];
    }

    const [courses, assessments, attempts] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title', 'slug').all(),
      this.database.orm.public.Assessment.where({ status: 'PUBLISHED' }).all(),
      this.database.orm.public.AssessmentAttempt.where({
        learnerId: user.id,
      }).all(),
    ]);

    const enrolledCourseIds = new Set(activeEnrolments.map((e) => e.courseId));
    const courseById = new Map(courses.map((c) => [c.id, c]));

    return assessments
      .filter((a) => enrolledCourseIds.has(a.courseId))
      .map((assessment) => {
        const myAttempts = attempts.filter(
          (att) => att.assessmentId === assessment.id,
        );
        const graded = myAttempts.filter((att) => att.status === 'GRADED');
        const inProgress = myAttempts.find(
          (att) => att.status === 'IN_PROGRESS',
        );
        const bestPercentage = graded.length
          ? Math.max(...graded.map((att) => att.percentage))
          : 0;
        const passed = graded.some((att) => att.passed);
        return {
          ...assessment,
          course: courseById.get(assessment.courseId) ?? null,
          attemptsUsed: myAttempts.length,
          attemptsRemaining: Math.max(
            0,
            assessment.maxAttempts - myAttempts.length,
          ),
          bestPercentage,
          passed,
          inProgressAttemptId: inProgress?.id ?? null,
        };
      });
  }

  async getCourseAssessments(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseAccess(user, courseId);

    const [assessments, attempts] = await Promise.all([
      this.database.orm.public.Assessment.where({
        courseId,
        status: 'PUBLISHED',
      })
        .orderBy((a) => a.createdAt.asc())
        .all(),
      this.database.orm.public.AssessmentAttempt.where({
        learnerId: user.id,
      }).all(),
    ]);

    return assessments.map((assessment) => {
      const myAttempts = attempts.filter(
        (att) => att.assessmentId === assessment.id,
      );
      const graded = myAttempts.filter((att) => att.status === 'GRADED');
      const inProgress = myAttempts.find(
        (att) => att.status === 'IN_PROGRESS',
      );
      return {
        ...assessment,
        attemptsUsed: myAttempts.length,
        attemptsRemaining: Math.max(
          0,
          assessment.maxAttempts - myAttempts.length,
        ),
        bestPercentage: graded.length
          ? Math.max(...graded.map((att) => att.percentage))
          : 0,
        passed: graded.some((att) => att.passed),
        inProgressAttemptId: inProgress?.id ?? null,
      };
    });
  }

  async startAttempt(user: AuthenticatedUser, assessmentId: string) {
    const assessment = await this.database.orm.public.Assessment.where({
      id: assessmentId,
      status: 'PUBLISHED',
    }).first();
    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }

    await this.assertCourseAccess(user, assessment.courseId);

    const now = Date.now();
    if (
      assessment.availableFrom &&
      assessment.availableFrom.getTime() > now
    ) {
      throw new BadRequestException('This assessment is not open yet.');
    }
    if (
      assessment.availableUntil &&
      assessment.availableUntil.getTime() < now
    ) {
      throw new BadRequestException('This assessment has closed.');
    }

    const attempts = await this.database.orm.public.AssessmentAttempt.where({
      assessmentId,
      learnerId: user.id,
    }).all();

    const existing = attempts.find((att) => att.status === 'IN_PROGRESS');
    if (existing) {
      return existing;
    }

    if (attempts.length >= assessment.maxAttempts) {
      throw new BadRequestException(
        'You have used all allowed attempts for this assessment.',
      );
    }

    const questions = await this.database.orm.public.Question.where({
      assessmentId,
    })
      .orderBy((q) => q.position.asc())
      .all();

    if (questions.length === 0) {
      throw new BadRequestException(
        'This assessment does not have any questions yet.',
      );
    }

    const orderedIds = assessment.randomizeQuestions
      ? shuffleArray(questions.map((q) => q.id))
      : questions.map((q) => q.id);

    const expiresAt =
      assessment.timeLimitMinutes > 0
        ? new Date(now + assessment.timeLimitMinutes * 60_000)
        : null;

    return this.database.orm.public.AssessmentAttempt.create({
      assessmentId,
      learnerId: user.id,
      status: 'IN_PROGRESS',
      questionOrder: JSON.stringify(orderedIds),
      maxScore: questions.reduce((sum, q) => sum + q.marks, 0),
      startedAt: new Date(now),
      expiresAt,
    });
  }

  async getAttemptPaper(user: AuthenticatedUser, attemptId: string) {
    const attempt = await this.database.orm.public.AssessmentAttempt.where({
      id: attemptId,
    }).first();
    if (!attempt) {
      throw new NotFoundException('Attempt not found.');
    }
    if (attempt.learnerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('You cannot access this attempt.');
    }

    const [assessment, questions] = await Promise.all([
      this.database.orm.public.Assessment.where({
        id: attempt.assessmentId,
      }).first(),
      this.database.orm.public.Question.where({
        assessmentId: attempt.assessmentId,
      })
        .orderBy((q) => q.position.asc())
        .all(),
    ]);

    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }

    const questionById = new Map(questions.map((q) => [q.id, q]));
    const order = parseStringArray(attempt.questionOrder);
    const orderedQuestions =
      order.length > 0
        ? order
            .map((id) => questionById.get(id))
            .filter((q): q is NonNullable<typeof q> => Boolean(q))
        : questions;

    const sanitizedQuestions = orderedQuestions.map((q) => {
      const options = parseStringArray(q.options);
      const finalOptions =
        assessment.randomizeOptions &&
        (q.type === 'single_choice' || q.type === 'multiple_select')
          ? shuffleArray(options)
          : options;
      return {
        id: q.id,
        questionText: q.questionText,
        type: q.type,
        options: finalOptions,
        marks: q.marks,
        imageUrl: q.imageUrl,
      };
    });

    return {
      attempt,
      assessment,
      deadline: attempt.expiresAt,
      questions: sanitizedQuestions,
    };
  }

  async submitAttempt(
    user: AuthenticatedUser,
    attemptId: string,
    input: SubmitAttemptDto,
  ) {
    const attempt = await this.database.orm.public.AssessmentAttempt.where({
      id: attemptId,
    }).first();
    if (!attempt) {
      throw new NotFoundException('Attempt not found.');
    }
    if (attempt.learnerId !== user.id) {
      throw new ForbiddenException('You can only submit your own attempt.');
    }
    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('This attempt has already been submitted.');
    }

    if (
      attempt.expiresAt &&
      Date.now() > attempt.expiresAt.getTime() + 60_000
    ) {
      await this.database.orm.public.AssessmentAttempt.where({
        id: attempt.id,
      }).update({
        status: 'EXPIRED',
        submittedAt: new Date(),
      });
      throw new BadRequestException(
        'Time expired before your answers were submitted.',
      );
    }

    const [assessment, questions] = await Promise.all([
      this.database.orm.public.Assessment.where({
        id: attempt.assessmentId,
      }).first(),
      this.database.orm.public.Question.where({
        assessmentId: attempt.assessmentId,
      })
        .orderBy((q) => q.position.asc())
        .all(),
    ]);

    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }

    const answerMap = new Map(
      input.answers.map((item) => [item.questionId, item.answer]),
    );

    let score = 0;
    let maxScore = 0;

    const review = questions.map((question) => {
      const correctAnswers = parseStringArray(question.correctAnswers);
      const given = answerMap.get(question.id);
      const isCorrect = gradeQuestion(question.type, correctAnswers, given);
      maxScore += question.marks;
      if (isCorrect) {
        score += question.marks;
      }
      return {
        questionId: question.id,
        questionText: question.questionText,
        given: given ?? null,
        isCorrect,
        marksAwarded: isCorrect ? question.marks : 0,
        marks: question.marks,
        ...(assessment.showResultsImmediately
          ? { correctAnswers, explanation: question.explanation }
          : {}),
      };
    });

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = percentage >= assessment.passMark;

    const updated = await this.database.orm.public.AssessmentAttempt.where({
      id: attempt.id,
    }).update({
      status: 'GRADED',
      answers: JSON.stringify(input.answers),
      score,
      maxScore,
      percentage,
      passed,
      submittedAt: new Date(),
    });

    await Promise.all([
      this.database.orm.public.Notification.create({
        userId: user.id,
        title: `Assessment ${passed ? 'passed' : 'completed'}`,
        body: `You scored ${percentage}% on "${assessment.title}".`,
        type: 'ASSESSMENT_RESULT',
        link: '/results',
      }),
      this.database.orm.public.AuditLog.create({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ASSESSMENT_GRADED',
        entityType: 'AssessmentAttempt',
        entityId: attempt.id,
        summary: `Graded attempt for "${assessment.title}" (${percentage}%)`,
      }),
    ]);

    return {
      attempt: updated,
      score,
      maxScore,
      percentage,
      passed,
      review: assessment.showResultsImmediately ? review : [],
    };
  }

  async listAssessmentsForCourse(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseOwner(user, courseId);
    const assessments = await this.database.orm.public.Assessment.where({
      courseId,
    })
      .orderBy((a) => a.createdAt.desc())
      .all();

    return Promise.all(
      assessments.map(async (assessment) => ({
        ...assessment,
        questionCount: (
          await this.database.orm.public.Question.select('id')
            .where({ assessmentId: assessment.id })
            .all()
        ).length,
      })),
    );
  }

  async saveAssessment(
    user: AuthenticatedUser,
    courseId: string,
    input: SaveAssessmentDto,
  ) {
    await this.assertCourseOwner(user, courseId);

    if (input.assessmentId) {
      const existing = await this.database.orm.public.Assessment.where({
        id: input.assessmentId,
        courseId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Assessment not found.');
      }

      return this.database.orm.public.Assessment.where({
        id: existing.id,
      }).update({
        title: input.title.trim(),
        type: input.type,
        instructions: input.instructions?.trim() ?? existing.instructions,
        timeLimitMinutes: input.timeLimitMinutes ?? existing.timeLimitMinutes,
        maxAttempts: input.maxAttempts ?? existing.maxAttempts,
        passMark: input.passMark ?? existing.passMark,
        randomizeQuestions:
          input.randomizeQuestions ?? existing.randomizeQuestions,
        randomizeOptions: input.randomizeOptions ?? existing.randomizeOptions,
        showResultsImmediately:
          input.showResultsImmediately ?? existing.showResultsImmediately,
        availableFrom: input.availableFrom
          ? new Date(input.availableFrom)
          : existing.availableFrom,
        availableUntil: input.availableUntil
          ? new Date(input.availableUntil)
          : existing.availableUntil,
      });
    }

    return this.database.orm.public.Assessment.create({
      courseId,
      instructorId: user.id,
      title: input.title.trim(),
      type: input.type,
      instructions: input.instructions?.trim() || null,
      timeLimitMinutes: input.timeLimitMinutes ?? 0,
      maxAttempts: input.maxAttempts ?? 1,
      passMark: input.passMark ?? 60,
      randomizeQuestions: input.randomizeQuestions ?? false,
      randomizeOptions: input.randomizeOptions ?? false,
      showResultsImmediately: input.showResultsImmediately ?? true,
      availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
      availableUntil: input.availableUntil
        ? new Date(input.availableUntil)
        : null,
      status: 'DRAFT',
    });
  }

  async publishAssessment(
    user: AuthenticatedUser,
    assessmentId: string,
    publish: boolean,
  ) {
    const assessment = await this.assertAssessmentOwner(user, assessmentId);

    if (publish) {
      const questions = await this.database.orm.public.Question.where({
        assessmentId,
      }).all();
      if (questions.length === 0) {
        throw new BadRequestException(
          'Add at least one question before publishing.',
        );
      }
      const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
      return this.database.orm.public.Assessment.where({
        id: assessment.id,
      }).update({
        status: 'PUBLISHED',
        totalMarks,
      });
    }

    return this.database.orm.public.Assessment.where({
      id: assessment.id,
    }).update({
      status: 'DRAFT',
    });
  }

  async deleteAssessment(user: AuthenticatedUser, assessmentId: string) {
    await this.assertAssessmentOwner(user, assessmentId);
    const attemptCount = (
      await this.database.orm.public.AssessmentAttempt.select('id')
        .where({ assessmentId })
        .all()
    ).length;
    if (attemptCount > 0) {
      throw new BadRequestException(
        'Assessments with learner attempts cannot be deleted.',
      );
    }

    await this.database.orm.public.Question.where({ assessmentId }).delete();
    await this.database.orm.public.Assessment.where({
      id: assessmentId,
    }).delete();

    return { success: true };
  }

  async listQuestions(user: AuthenticatedUser, assessmentId: string) {
    const assessment = await this.assertAssessmentOwner(user, assessmentId);
    const questions = await this.database.orm.public.Question.where({
      assessmentId,
    })
      .orderBy((q) => q.position.asc())
      .all();

    return {
      assessment,
      questions: questions.map((q) => ({
        ...q,
        options: parseStringArray(q.options),
        correctAnswers: parseStringArray(q.correctAnswers),
      })),
    };
  }

  async saveQuestion(
    user: AuthenticatedUser,
    assessmentId: string,
    input: SaveQuestionDto,
  ) {
    await this.assertAssessmentOwner(user, assessmentId);

    const options =
      input.type === 'true_false' ? ['True', 'False'] : (input.options ?? []);

    let saved;
    if (input.questionId) {
      const existing = await this.database.orm.public.Question.where({
        id: input.questionId,
        assessmentId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Question not found.');
      }
      saved = await this.database.orm.public.Question.where({
        id: existing.id,
      }).update({
        questionText: input.questionText.trim(),
        type: input.type,
        options: JSON.stringify(options),
        correctAnswers: JSON.stringify(input.correctAnswers),
        marks: input.marks ?? existing.marks,
        position: input.position ?? existing.position,
        explanation: input.explanation?.trim() ?? existing.explanation,
        imageUrl: input.imageUrl?.trim() ?? existing.imageUrl,
      });
    } else {
      const count = (
        await this.database.orm.public.Question.select('id')
          .where({ assessmentId })
          .all()
      ).length;
      saved = await this.database.orm.public.Question.create({
        assessmentId,
        questionText: input.questionText.trim(),
        type: input.type,
        options: JSON.stringify(options),
        correctAnswers: JSON.stringify(input.correctAnswers),
        marks: input.marks ?? 1,
        position: input.position ?? count,
        explanation: input.explanation?.trim() || null,
        imageUrl: input.imageUrl?.trim() || null,
      });
    }

    await this.refreshTotalMarks(assessmentId);
    return saved;
  }

  async deleteQuestion(user: AuthenticatedUser, questionId: string) {
    const question = await this.database.orm.public.Question.where({
      id: questionId,
    }).first();
    if (!question) {
      throw new NotFoundException('Question not found.');
    }

    await this.assertAssessmentOwner(user, question.assessmentId);
    await this.database.orm.public.Question.where({ id: questionId }).delete();
    await this.refreshTotalMarks(question.assessmentId);
    return { success: true };
  }

  async listCourseAttempts(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseOwner(user, courseId);
    const assessments = await this.database.orm.public.Assessment.select(
      'id',
      'title',
    )
      .where({ courseId })
      .all();
    const assessmentIds = new Set(assessments.map((a) => a.id));
    if (assessmentIds.size === 0) {
      return [];
    }

    const attempts = await this.database.orm.public.AssessmentAttempt.orderBy(
      (att) => att.createdAt.desc(),
    )
      .limit(200)
      .all();

    const filtered = attempts
      .filter((att) => assessmentIds.has(att.assessmentId))
      .slice(0, 100);
    const titleById = new Map(assessments.map((a) => [a.id, a.title]));

    return Promise.all(
      filtered.map(async (att) => {
        const learner = await this.database.orm.public.User.select(
          'id',
          'fullName',
          'email',
        )
          .where({ id: att.learnerId })
          .first();
        return {
          ...att,
          assessmentTitle: titleById.get(att.assessmentId) ?? 'Assessment',
          learner,
        };
      }),
    );
  }

  private async refreshTotalMarks(assessmentId: string) {
    const questions = await this.database.orm.public.Question.select('marks')
      .where({ assessmentId })
      .all();
    const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
    await this.database.orm.public.Assessment.where({
      id: assessmentId,
    }).update({ totalMarks });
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

  private async assertAssessmentOwner(
    user: AuthenticatedUser,
    assessmentId: string,
  ) {
    const assessment = await this.database.orm.public.Assessment.where({
      id: assessmentId,
    }).first();
    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }
    await this.assertCourseOwner(user, assessment.courseId);
    return assessment;
  }
}
