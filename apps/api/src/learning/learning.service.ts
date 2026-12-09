import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  CreateCourseDto,
  CreateCourseReviewDto,
  CreateAssessmentDto,
  CreateAssignmentDto,
  GradeAssignmentSubmissionDto,
  CreateLessonDto,
  RecordAssessmentResultDto,
  CreateSectionDto,
  SubmitAssignmentDto,
  UpdateCourseDto,
  UpdateLessonProgressDto,
} from './dto/course.dto.js';

@Injectable()
export class LearningService {
  constructor(private readonly database: DatabaseService) {}

  async listCourses() {
    return this.database.orm.public.Course.select(
      'id',
      'title',
      'slug',
      'description',
      'price',
      'currency',
      'createdAt',
    )
      .where({ status: 'PUBLISHED' })
      .orderBy((course) => course.createdAt.desc())
      .limit(50)
      .all();
  }

  async getCourse(slug: string) {
    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'slug',
      'description',
      'price',
      'currency',
      'status',
      'createdAt',
    )
      .where({ slug, status: 'PUBLISHED' })
      .first();

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    const sections = await this.database.orm.public.CourseSection.select(
      'id',
      'title',
      'description',
      'position',
    )
      .where({ courseId: course.id })
      .orderBy((section) => section.position.asc())
      .all();

    const outline = await Promise.all(
      sections.map(async (section) => ({
        ...section,
        lessons: await this.database.orm.public.Lesson.select(
          'id',
          'title',
          'type',
          'durationMinutes',
          'position',
        )
          .where({ sectionId: section.id })
          .orderBy((lesson) => lesson.position.asc())
          .all(),
      })),
    );

    return { ...course, sections: outline };
  }

  async createCourse(user: AuthenticatedUser, input: CreateCourseDto) {
    this.assertInstructor(user);
    const course = await this.database.orm.public.Course.create({
      instructorId: user.id,
      title: input.title.trim(),
      slug: input.slug,
      description: input.description.trim(),
      price: input.price ?? 0,
      currency: input.currency ?? 'KES',
      status: 'DRAFT',
    });

    await this.audit(user, 'COURSE_CREATED', 'Course', course.id, course.title);
    return course;
  }

  async updateCourse(
    user: AuthenticatedUser,
    courseId: string,
    input: UpdateCourseDto,
  ) {
    await this.assertCanManageCourse(user, courseId);
    const changes: {
      title?: string;
      description?: string;
      price?: number;
      currency?: string;
      status?: UpdateCourseDto['status'];
    } = {};
    if (input.title !== undefined) changes.title = input.title.trim();
    if (input.description !== undefined) {
      changes.description = input.description.trim();
    }
    if (input.price !== undefined) changes.price = input.price;
    if (input.currency !== undefined) changes.currency = input.currency;
    if (input.status !== undefined) changes.status = input.status;
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('At least one course field is required.');
    }

    const course = await this.database.orm.public.Course.where({
      id: courseId,
    }).update(changes);
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    await this.audit(
      user,
      'COURSE_UPDATED',
      'Course',
      course.id,
      `Updated course ${course.title}.`,
    );
    return course;
  }

  async createSection(
    user: AuthenticatedUser,
    courseId: string,
    input: CreateSectionDto,
  ) {
    await this.assertCanManageCourse(user, courseId);
    const section = await this.database.orm.public.CourseSection.create({
      courseId,
      title: input.title.trim(),
      description: input.description?.trim() ?? null,
      position: input.position ?? 0,
    });
    await this.audit(
      user,
      'COURSE_SECTION_CREATED',
      'CourseSection',
      section.id,
      section.title,
    );
    return section;
  }

  async createLesson(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    input: CreateLessonDto,
  ) {
    await this.assertCanManageCourse(user, courseId);
    const section = await this.database.orm.public.CourseSection.select('id')
      .where({ id: sectionId, courseId })
      .first();
    if (!section) {
      throw new NotFoundException('Course section not found.');
    }

    const lesson = await this.database.orm.public.Lesson.create({
      courseId,
      sectionId,
      title: input.title.trim(),
      type: input.type,
      content: input.content ?? null,
      mediaUrl: input.mediaUrl ?? null,
      externalUrl: input.externalUrl ?? null,
      durationMinutes: input.durationMinutes,
      position: input.position,
      isMandatory: input.isMandatory ?? true,
    });
    await this.audit(user, 'LESSON_CREATED', 'Lesson', lesson.id, lesson.title);
    return lesson;
  }

  async createAssignment(
    user: AuthenticatedUser,
    courseId: string,
    input: CreateAssignmentDto,
  ) {
    await this.assertCanManageCourse(user, courseId);
    const assignment = await this.database.orm.public.Assignment.create({
      courseId,
      instructorId: user.id,
      title: input.title.trim(),
      description: input.description?.trim() ?? null,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      status: input.status ?? 'DRAFT',
    });
    await this.audit(
      user,
      'ASSIGNMENT_CREATED',
      'Assignment',
      assignment.id,
      assignment.title,
    );
    return assignment;
  }

  async createAssessment(
    user: AuthenticatedUser,
    courseId: string,
    input: CreateAssessmentDto,
  ) {
    await this.assertCanManageCourse(user, courseId);
    const assessment = await this.database.orm.public.Assessment.create({
      courseId,
      instructorId: user.id,
      title: input.title.trim(),
      status: input.status ?? 'DRAFT',
    });
    await this.audit(
      user,
      'ASSESSMENT_CREATED',
      'Assessment',
      assessment.id,
      assessment.title,
    );
    return assessment;
  }

  async getLesson(user: AuthenticatedUser, courseId: string, lessonId: string) {
    await this.assertCourseAccess(user, courseId);
    const lesson = await this.database.orm.public.Lesson.select(
      'id',
      'courseId',
      'sectionId',
      'title',
      'type',
      'content',
      'mediaUrl',
      'externalUrl',
      'durationMinutes',
      'position',
      'isMandatory',
    )
      .where({ id: lessonId, courseId })
      .first();
    if (!lesson) {
      throw new NotFoundException('Lesson not found.');
    }

    const resources = await this.database.orm.public.LearningResource.select(
      'id',
      'title',
      'fileUri',
      'fileName',
      'fileSize',
      'downloadable',
    )
      .where({ lessonId })
      .orderBy((resource) => resource.createdAt.asc())
      .all();
    return { ...lesson, resources };
  }

  async enrol(user: AuthenticatedUser, courseId: string) {
    this.assertStudent(user);
    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'price',
      'currency',
      'status',
    )
      .where({ id: courseId, status: 'PUBLISHED' })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    const existing = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
      courseId,
    }).first();
    if (existing?.status === 'ACTIVE' || existing?.status === 'COMPLETED') {
      return existing;
    }

    const now = new Date();
    const isFree = course.price === 0;
    const enrolment = await this.database.client.transaction(async (tx) => {
      const current = await tx.orm.public.Enrolment.where({
        learnerId: user.id,
        courseId,
      }).first();

      const saved = current
        ? await tx.orm.public.Enrolment.where({ id: current.id }).update({
            status: isFree ? 'ACTIVE' : 'PENDING_PAYMENT',
            paymentRequired: !isFree,
            amountPaid: 0,
            ...(isFree ? { enrolledAt: now } : {}),
          })
        : await tx.orm.public.Enrolment.create({
            learnerId: user.id,
            courseId,
            status: isFree ? 'ACTIVE' : 'PENDING_PAYMENT',
            paymentRequired: !isFree,
            amountPaid: 0,
            currency: course.currency,
            ...(isFree ? { enrolledAt: now } : {}),
          });

      if (!saved) {
        throw new ConflictException('Could not create course enrolment.');
      }

      if (isFree) {
        await tx.orm.public.Notification.create({
          userId: user.id,
          title: 'You are enrolled',
          body: `You can now start learning ${course.title}.`,
          type: 'ENROLMENT',
          link: `/courses/${courseId}`,
        });
        await tx.orm.public.AuditLog.create({
          actorId: user.id,
          actorEmail: user.email,
          action: 'ENROLMENT_ACTIVATED',
          entityType: 'Enrolment',
          entityId: saved.id,
          summary: `Free enrolment activated for ${course.title}.`,
        });
      }
      return saved;
    });

    return enrolment;
  }

  async myEnrolments(user: AuthenticatedUser) {
    const enrolments = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
    })
      .orderBy((enrolment) => enrolment.updatedAt.desc())
      .limit(100)
      .all();
    return Promise.all(
      enrolments.map(async (enrolment) => {
        const [course, existingReview] = await Promise.all([
          this.database.orm.public.Course.select(
            'id',
            'title',
            'slug',
            'description',
            'price',
            'currency',
            'instructorId',
          )
            .where({ id: enrolment.courseId })
            .first(),
          this.database.orm.public.CourseReview.select('id')
            .where({ courseId: enrolment.courseId, learnerId: user.id })
            .first(),
        ]);

        const instructor = course
          ? await this.database.orm.public.User.select('id', 'fullName')
              .where({ id: course.instructorId })
              .first()
          : null;

        return {
          ...enrolment,
          course: course
            ? {
                ...course,
                instructor,
              }
            : null,
          hasReviewed: Boolean(existingReview),
        };
      }),
    );
  }

  async listCourseReviews(courseId: string) {
    const reviews = await this.database.orm.public.CourseReview.where({
      courseId,
      status: 'PUBLISHED',
    })
      .orderBy((review) => review.createdAt.desc())
      .limit(30)
      .all();

    return Promise.all(
      reviews.map(async (review) => ({
        ...review,
        learner: await this.database.orm.public.User.select('id', 'fullName')
          .where({ id: review.learnerId })
          .first(),
      })),
    );
  }

  async createCourseReview(
    user: AuthenticatedUser,
    courseId: string,
    input: CreateCourseReviewDto,
  ) {
    this.assertStudent(user);

    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }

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
      throw new ForbiddenException(
        'Only learners enrolled in this course can review it.',
      );
    }

    const existing = await this.database.orm.public.CourseReview.select('id')
      .where({ courseId, learnerId: user.id })
      .first();
    if (existing) {
      throw new BadRequestException('You have already reviewed this course.');
    }

    const rating = Math.round(input.rating);
    const review = await this.database.orm.public.CourseReview.create({
      courseId,
      learnerId: user.id,
      rating,
      title: input.title?.trim() ?? '',
      body: input.body?.trim() ?? '',
      status: 'PUBLISHED',
    });

    if (course.instructorId && course.instructorId !== user.id) {
      await this.database.orm.public.Notification.create({
        userId: course.instructorId,
        title: 'New course review',
        body: `${user.fullName} rated "${course.title}" ${rating}/5.`,
        type: 'REVIEW_CREATED',
        link: `/instructor/courses/${course.id}`,
      });
    }

    return review;
  }

  async updateProgress(
    user: AuthenticatedUser,
    lessonId: string,
    input: UpdateLessonProgressDto,
  ) {
    this.assertStudent(user);
    const lesson = await this.database.orm.public.Lesson.select(
      'id',
      'courseId',
      'title',
      'isMandatory',
    )
      .where({ id: lessonId })
      .first();
    if (!lesson) {
      throw new NotFoundException('Lesson not found.');
    }

    const enrolment = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
      courseId: lesson.courseId,
    }).first();
    if (
      !enrolment ||
      (enrolment.status !== 'ACTIVE' && enrolment.status !== 'COMPLETED')
    ) {
      throw new ForbiddenException('An active enrolment is required.');
    }

    const existing = await this.database.orm.public.LessonProgress.where({
      learnerId: user.id,
      lessonId,
    }).first();
    const now = new Date();
    const completed = input.completed ?? existing?.completed ?? false;
    const progress = existing
      ? await this.database.orm.public.LessonProgress.where({
          id: existing.id,
        }).update({
          enrolmentId: enrolment.id,
          completed,
          completedAt: completed ? (existing.completedAt ?? now) : null,
          lastPosition: input.lastPosition ?? existing.lastPosition,
          secondsWatched: input.secondsWatched ?? existing.secondsWatched,
        })
      : await this.database.orm.public.LessonProgress.create({
          learnerId: user.id,
          lessonId,
          enrolmentId: enrolment.id,
          completed,
          completedAt: completed ? now : null,
          lastPosition: input.lastPosition ?? 0,
          secondsWatched: input.secondsWatched ?? 0,
        });

    if (!progress) {
      throw new ConflictException('Could not save lesson progress.');
    }

    await this.refreshEnrolmentProgress(user.id, enrolment.id, lesson.courseId);
    return progress;
  }

  async getCourseAccess(user: AuthenticatedUser, courseId: string) {
    const [course, enrolment] = await Promise.all([
      this.database.orm.public.Course.select('id', 'instructorId')
        .where({ id: courseId })
        .first(),
      this.database.orm.public.Enrolment.where({
        learnerId: user.id,
        courseId,
      }).first(),
    ]);

    const hasAccess = Boolean(
      enrolment &&
        (enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED'),
    );
    const pending =
      enrolment?.status === 'PENDING_PAYMENT' ? enrolment : null;
    const isInstructorOfCourse = Boolean(
      course && (course.instructorId === user.id || user.role === 'ADMIN'),
    );

    return {
      enrolled: hasAccess,
      enrolment: hasAccess ? enrolment : null,
      pending,
      isInstructorOfCourse,
    };
  }

  async getLearningSession(
    user: AuthenticatedUser,
    courseId: string,
    requestedLessonId?: string,
  ) {
    await this.assertCourseAccess(user, courseId);

    const [course, sections, lessons, progressRows, enrolment, assessments, assignments] =
      await Promise.all([
        this.database.orm.public.Course.where({ id: courseId }).first(),
        this.database.orm.public.CourseSection.where({ courseId })
          .orderBy((section) => section.position.asc())
          .all(),
        this.database.orm.public.Lesson.where({ courseId })
          .orderBy((lesson) => lesson.position.asc())
          .all(),
        this.database.orm.public.LessonProgress.where({
          learnerId: user.id,
        }).all(),
        this.database.orm.public.Enrolment.where({
          learnerId: user.id,
          courseId,
        }).first(),
        this.database.orm.public.Assessment.where({
          courseId,
          status: 'PUBLISHED',
        })
          .orderBy((item) => item.createdAt.asc())
          .all(),
        this.database.orm.public.Assignment.where({
          courseId,
          status: 'PUBLISHED',
        })
          .orderBy((item) => item.dueAt.asc())
          .all(),
      ]);

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    const orderedLessons = sections.flatMap((section) =>
      lessons.filter((lesson) => lesson.sectionId === section.id),
    );
    const activeLesson =
      orderedLessons.find((lesson) => lesson.id === requestedLessonId) ??
      orderedLessons.find((lesson) => lesson.id === enrolment?.lastLessonId) ??
      orderedLessons[0] ??
      null;

    const resources = activeLesson
      ? await this.database.orm.public.LearningResource.where({
          lessonId: activeLesson.id,
        }).all()
      : [];

    const progressByLesson = new Map(
      progressRows.map((row) => [row.lessonId, row]),
    );

    const activeIndex = activeLesson
      ? orderedLessons.findIndex((lesson) => lesson.id === activeLesson.id)
      : -1;
    const previousLessonId =
      activeIndex > 0 ? orderedLessons[activeIndex - 1]?.id ?? null : null;
    const nextLessonId =
      activeIndex >= 0 && activeIndex < orderedLessons.length - 1
        ? orderedLessons[activeIndex + 1]?.id ?? null
        : null;

    if (
      enrolment &&
      (enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED') &&
      activeLesson
    ) {
      await this.database.orm.public.Enrolment.where({
        id: enrolment.id,
      }).update({
        lastLessonId: activeLesson.id,
        lastActivityAt: new Date(),
      });
    }

    const mandatoryLessons = orderedLessons.filter((lesson) => lesson.isMandatory);
    const completedMandatory = mandatoryLessons.filter(
      (lesson) => progressByLesson.get(lesson.id)?.completed,
    ).length;
    const progressPercent = mandatoryLessons.length
      ? Math.round((completedMandatory / mandatoryLessons.length) * 100)
      : 0;

    return {
      course,
      enrolment,
      sections: sections.map((section) => ({
        ...section,
        lessons: lessons
          .filter((lesson) => lesson.sectionId === section.id)
          .map((lesson) => ({
            ...lesson,
            completed: Boolean(progressByLesson.get(lesson.id)?.completed),
            lastPosition: progressByLesson.get(lesson.id)?.lastPosition ?? 0,
          })),
      })),
      activeLesson: activeLesson
        ? {
            ...activeLesson,
            completed: Boolean(progressByLesson.get(activeLesson.id)?.completed),
            lastPosition:
              progressByLesson.get(activeLesson.id)?.lastPosition ?? 0,
            resources,
          }
        : null,
      progressPercent,
      completedLessons: orderedLessons.filter(
        (lesson) => progressByLesson.get(lesson.id)?.completed,
      ).length,
      totalLessons: orderedLessons.length,
      previousLessonId,
      nextLessonId,
      assessments,
      assignments,
    };
  }

  async setLessonCompletion(
    user: AuthenticatedUser,
    courseId: string,
    lessonId: string,
    completed: boolean,
  ) {
    this.assertStudent(user);
    const lesson = await this.database.orm.public.Lesson.select('id', 'courseId')
      .where({ id: lessonId, courseId })
      .first();
    if (!lesson) {
      throw new NotFoundException('Lesson not found in this course.');
    }

    return this.updateProgress(user, lessonId, { completed });
  }

  async saveLessonPosition(
    user: AuthenticatedUser,
    courseId: string,
    lessonId: string,
    position: number,
    seconds?: number,
  ) {
    this.assertStudent(user);
    const lesson = await this.database.orm.public.Lesson.select('id', 'courseId')
      .where({ id: lessonId, courseId })
      .first();
    if (!lesson) {
      throw new NotFoundException('Lesson not found in this course.');
    }

    const enrolment = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
      courseId,
    }).first();
    if (
      !enrolment ||
      (enrolment.status !== 'ACTIVE' && enrolment.status !== 'COMPLETED')
    ) {
      return { saved: false };
    }

    await this.updateProgress(user, lessonId, {
      lastPosition: position,
      ...(typeof seconds === 'number' ? { secondsWatched: seconds } : {}),
    });
    return { saved: true };
  }

  async assignments(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseAccess(user, courseId);
    return this.database.orm.public.Assignment.select(
      'id',
      'courseId',
      'title',
      'description',
      'dueAt',
      'status',
    )
      .where({ courseId, status: 'PUBLISHED' })
      .orderBy((assignment) => assignment.dueAt.asc())
      .all();
  }

  async submitAssignment(
    user: AuthenticatedUser,
    assignmentId: string,
    input: SubmitAssignmentDto,
  ) {
    this.assertStudent(user);
    if (!input.content?.trim() && !input.attachmentUrl) {
      throw new BadRequestException(
        'Provide written work or an attachment URL.',
      );
    }

    const assignment = await this.database.orm.public.Assignment.select(
      'id',
      'courseId',
      'instructorId',
      'title',
    )
      .where({ id: assignmentId, status: 'PUBLISHED' })
      .first();
    if (!assignment) {
      throw new NotFoundException('Published assignment not found.');
    }
    const enrolment = await this.database.orm.public.Enrolment.select('id')
      .where({
        learnerId: user.id,
        courseId: assignment.courseId,
        status: 'ACTIVE',
      })
      .first();
    if (!enrolment) {
      throw new ForbiddenException('An active enrolment is required.');
    }

    const now = new Date();
    const submission = await this.database.client.transaction(async (tx) => {
      const existing = await tx.orm.public.AssignmentSubmission.where({
        assignmentId,
        learnerId: user.id,
      }).first();
      const saved = existing
        ? await tx.orm.public.AssignmentSubmission.where({
            id: existing.id,
          }).update({
            content: input.content?.trim() || null,
            attachmentUrl: input.attachmentUrl ?? null,
            submittedAt: now,
            grade: null,
            feedback: null,
            gradedAt: null,
          })
        : await tx.orm.public.AssignmentSubmission.create({
            assignmentId,
            learnerId: user.id,
            content: input.content?.trim() || null,
            attachmentUrl: input.attachmentUrl ?? null,
            submittedAt: now,
          });
      if (!saved) {
        throw new ConflictException('Could not save assignment submission.');
      }
      await tx.orm.public.Notification.create({
        userId: assignment.instructorId,
        title: 'Assignment submitted',
        body: `A learner submitted work for ${assignment.title}.`,
        type: 'ASSIGNMENT',
        link: '/instructor/grading',
      });
      await tx.orm.public.AuditLog.create({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ASSIGNMENT_SUBMITTED',
        entityType: 'AssignmentSubmission',
        entityId: saved.id,
        summary: `Assignment submitted: ${assignment.title}.`,
      });
      return saved;
    });
    return submission;
  }

  async assignmentSubmissions(user: AuthenticatedUser, assignmentId: string) {
    this.assertInstructor(user);
    const assignment = await this.database.orm.public.Assignment.select(
      'id',
      'courseId',
    )
      .where({ id: assignmentId })
      .first();
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }
    await this.assertCanManageCourse(user, assignment.courseId);
    return this.database.orm.public.AssignmentSubmission.select(
      'id',
      'learnerId',
      'content',
      'attachmentUrl',
      'submittedAt',
      'grade',
      'feedback',
      'gradedAt',
    )
      .where({ assignmentId })
      .orderBy((submission) => submission.submittedAt.desc())
      .all();
  }

  async gradeAssignmentSubmission(
    user: AuthenticatedUser,
    submissionId: string,
    input: GradeAssignmentSubmissionDto,
  ) {
    this.assertInstructor(user);
    const submission =
      await this.database.orm.public.AssignmentSubmission.where({
        id: submissionId,
      }).first();
    if (!submission) {
      throw new NotFoundException('Assignment submission not found.');
    }
    const assignment = await this.database.orm.public.Assignment.select(
      'id',
      'courseId',
      'title',
    )
      .where({ id: submission.assignmentId })
      .first();
    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }
    await this.assertCanManageCourse(user, assignment.courseId);

    const gradedAt = new Date();
    const updated = await this.database.client.transaction(async (tx) => {
      const saved = await tx.orm.public.AssignmentSubmission.where({
        id: submissionId,
      }).update({
        grade: input.grade,
        feedback: input.feedback?.trim() ?? null,
        gradedAt,
      });
      if (!saved) {
        throw new ConflictException('Could not save assignment grade.');
      }
      await tx.orm.public.Notification.create({
        userId: submission.learnerId,
        title: 'Assignment graded',
        body: `Your work for ${assignment.title} has been graded.`,
        type: 'ASSIGNMENT',
        link: '/assignments',
      });
      await tx.orm.public.AuditLog.create({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ASSIGNMENT_GRADED',
        entityType: 'AssignmentSubmission',
        entityId: submission.id,
        summary: `Assignment graded: ${assignment.title}.`,
      });
      return saved;
    });
    return updated;
  }

  async assessments(user: AuthenticatedUser, courseId: string) {
    await this.assertCourseAccess(user, courseId);
    return this.database.orm.public.Assessment.select(
      'id',
      'courseId',
      'title',
      'status',
    )
      .where({ courseId, status: 'PUBLISHED' })
      .orderBy((assessment) => assessment.createdAt.desc())
      .all();
  }

  async assessmentResults(user: AuthenticatedUser, assessmentId: string) {
    this.assertStudent(user);
    const assessment = await this.database.orm.public.Assessment.select(
      'id',
      'courseId',
    )
      .where({ id: assessmentId, status: 'PUBLISHED' })
      .first();
    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }
    await this.assertCourseAccess(user, assessment.courseId);
    return this.database.orm.public.AssessmentAttempt.select(
      'id',
      'status',
      'percentage',
      'passed',
      'submittedAt',
    )
      .where({ assessmentId, learnerId: user.id })
      .orderBy((attempt) => attempt.submittedAt.desc())
      .all();
  }

  async recordAssessmentResult(
    user: AuthenticatedUser,
    assessmentId: string,
    input: RecordAssessmentResultDto,
  ) {
    this.assertInstructor(user);
    const assessment = await this.database.orm.public.Assessment.select(
      'id',
      'courseId',
      'title',
    )
      .where({ id: assessmentId })
      .first();
    if (!assessment) {
      throw new NotFoundException('Assessment not found.');
    }
    await this.assertCanManageCourse(user, assessment.courseId);

    const enrolment = await this.database.orm.public.Enrolment.select(
      'id',
      'status',
    )
      .where({
        learnerId: input.learnerId,
        courseId: assessment.courseId,
      })
      .first();
    if (
      !enrolment ||
      (enrolment.status !== 'ACTIVE' && enrolment.status !== 'COMPLETED')
    ) {
      throw new NotFoundException('Learner enrolment not found.');
    }

    const submittedAt = new Date();
    const result = await this.database.client.transaction(async (tx) => {
      const attempt = await tx.orm.public.AssessmentAttempt.create({
        assessmentId,
        learnerId: input.learnerId,
        status: 'GRADED',
        percentage: input.percentage,
        passed: input.passed,
        submittedAt,
      });
      await tx.orm.public.Notification.create({
        userId: input.learnerId,
        title: 'Assessment result published',
        body: `Your result for ${assessment.title} is ${Math.round(input.percentage)}%.`,
        type: 'ASSESSMENT',
        link: '/results',
      });
      await tx.orm.public.AuditLog.create({
        actorId: user.id,
        actorEmail: user.email,
        action: 'ASSESSMENT_RESULT_RECORDED',
        entityType: 'AssessmentAttempt',
        entityId: attempt.id,
        summary: `Assessment result recorded for ${assessment.title}.`,
      });
      return attempt;
    });
    return result;
  }

  async notifications(user: AuthenticatedUser) {
    return this.database.orm.public.Notification.select(
      'id',
      'title',
      'body',
      'type',
      'link',
      'read',
      'createdAt',
    )
      .where({ userId: user.id })
      .orderBy((notification) => notification.createdAt.desc())
      .limit(20)
      .all();
  }

  async markNotificationRead(user: AuthenticatedUser, notificationId: string) {
    const updated = await this.database.orm.public.Notification.where({
      id: notificationId,
      userId: user.id,
    }).update({ read: true });
    if (!updated) {
      throw new NotFoundException('Notification not found.');
    }
    return updated;
  }

  async dashboard(user: AuthenticatedUser) {
    if (user.role !== 'STUDENT') {
      const managedCourses =
        user.role === 'ADMIN'
          ? await this.database.orm.public.Course.select(
              'id',
              'title',
              'slug',
              'status',
              'price',
              'currency',
            )
              .orderBy((course) => course.createdAt.desc())
              .limit(50)
              .all()
          : await this.database.orm.public.Course.select(
              'id',
              'title',
              'slug',
              'status',
              'price',
              'currency',
            )
              .where({ instructorId: user.id })
              .orderBy((course) => course.createdAt.desc())
              .limit(50)
              .all();
      const courses = await Promise.all(
        managedCourses.map(async (course) => {
          const enrolments = await this.database.orm.public.Enrolment.where({
            courseId: course.id,
          }).all();
          return {
            ...course,
            enrolmentCount: enrolments.length,
            pendingPaymentCount: enrolments.filter(
              (enrolment) => enrolment.status === 'PENDING_PAYMENT',
            ).length,
          };
        }),
      );
      return {
        stats: {
          publishedCourses: courses.filter(
            (course) => course.status === 'PUBLISHED',
          ).length,
          totalEnrolments: courses.reduce(
            (total, course) => total + course.enrolmentCount,
            0,
          ),
          pendingPayments: courses.reduce(
            (total, course) => total + course.pendingPaymentCount,
            0,
          ),
        },
        courses,
        assessmentResults: [],
        notifications: await this.notifications(user),
      };
    }

    const enrolments = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
    })
      .orderBy((enrolment) => enrolment.updatedAt.desc())
      .limit(20)
      .all();
    const courses = await Promise.all(
      enrolments.map(async (enrolment) => {
        const [course, lessons, completedLessons, assignments] =
          await Promise.all([
            this.database.orm.public.Course.select(
              'id',
              'title',
              'slug',
              'description',
              'price',
              'currency',
            )
              .where({ id: enrolment.courseId })
              .first(),
            this.database.orm.public.Lesson.select('id')
              .where({
                courseId: enrolment.courseId,
                isMandatory: true,
              })
              .all(),
            this.database.orm.public.LessonProgress.select('lessonId')
              .where({
                enrolmentId: enrolment.id,
                learnerId: user.id,
                completed: true,
              })
              .all(),
            enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED'
              ? this.database.orm.public.Assignment.select(
                  'id',
                  'title',
                  'dueAt',
                )
                  .where({
                    courseId: enrolment.courseId,
                    status: 'PUBLISHED',
                  })
                  .orderBy((assignment) => assignment.dueAt.asc())
                  .limit(5)
                  .all()
              : Promise.resolve([]),
          ]);
        const mandatoryLessonIds = new Set(lessons.map((lesson) => lesson.id));
        return {
          ...enrolment,
          course,
          lessonsCompleted: completedLessons.filter((progress) =>
            mandatoryLessonIds.has(progress.lessonId),
          ).length,
          totalLessons: lessons.length,
          assignments,
        };
      }),
    );
    const [attempts, notifications] = await Promise.all([
      this.database.orm.public.AssessmentAttempt.select(
        'id',
        'assessmentId',
        'percentage',
        'passed',
        'submittedAt',
      )
        .where({ learnerId: user.id, status: 'GRADED' })
        .orderBy((attempt) => attempt.submittedAt.desc())
        .limit(5)
        .all(),
      this.notifications(user),
    ]);

    const assessmentResults = await Promise.all(
      attempts.map(async (attempt) => ({
        ...attempt,
        assessment: await this.database.orm.public.Assessment.select(
          'id',
          'title',
        )
          .where({ id: attempt.assessmentId })
          .first(),
      })),
    );

    return {
      stats: {
        activeCourses: enrolments.filter((item) => item.status === 'ACTIVE')
          .length,
        completedCourses: enrolments.filter(
          (item) => item.status === 'COMPLETED',
        ).length,
        pendingPayments: enrolments.filter(
          (item) => item.status === 'PENDING_PAYMENT',
        ).length,
        lessonsCompleted: courses.reduce(
          (total, course) => total + course.lessonsCompleted,
          0,
        ),
      },
      courses,
      assessmentResults,
      notifications,
    };
  }

  private async refreshEnrolmentProgress(
    learnerId: string,
    enrolmentId: string,
    courseId: string,
  ): Promise<void> {
    const [mandatoryLessons, completedLessons] = await Promise.all([
      this.database.orm.public.Lesson.select('id')
        .where({ courseId, isMandatory: true })
        .all(),
      this.database.orm.public.LessonProgress.select('lessonId', 'completed')
        .where({ learnerId, enrolmentId, completed: true })
        .all(),
    ]);
    const total = mandatoryLessons.length;
    const mandatoryLessonIds = new Set(
      mandatoryLessons.map((lesson) => lesson.id),
    );
    const completed = completedLessons.filter((progress) =>
      mandatoryLessonIds.has(progress.lessonId),
    ).length;
    const progressPercent =
      total === 0 ? 0 : Math.floor((completed / total) * 100);
    const now = new Date();
    const finished = total > 0 && completed >= total;

    await this.database.orm.public.Enrolment.where({
      id: enrolmentId,
      learnerId,
      status: 'ACTIVE',
    }).update({
      lessonsCompleted: completed,
      progressPercent,
      lastActivityAt: now,
      ...(finished ? { status: 'COMPLETED', completedAt: now } : {}),
    });
  }

  private async assertCourseAccess(
    user: AuthenticatedUser,
    courseId: string,
  ): Promise<void> {
    const course = await this.database.orm.public.Course.select(
      'id',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (
      user.role === 'ADMIN' ||
      (user.role === 'INSTRUCTOR' && course.instructorId === user.id)
    ) {
      return;
    }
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
      throw new ForbiddenException(
        'An active or completed enrolment is required.',
      );
    }
  }

  private async assertCanManageCourse(
    user: AuthenticatedUser,
    courseId: string,
  ): Promise<void> {
    this.assertInstructor(user);
    const course = await this.database.orm.public.Course.select(
      'id',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (user.role !== 'ADMIN' && course.instructorId !== user.id) {
      throw new ForbiddenException('You cannot manage this course.');
    }
  }

  private assertInstructor(user: AuthenticatedUser): void {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }
  }

  private assertStudent(user: AuthenticatedUser): void {
    if (user.role !== 'STUDENT') {
      throw new ForbiddenException('Student access is required.');
    }
  }

  private async audit(
    user: AuthenticatedUser,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
  ): Promise<void> {
    await this.database.orm.public.AuditLog.create({
      actorId: user.id,
      actorEmail: user.email,
      action,
      entityType,
      entityId,
      summary,
    });
  }
}
