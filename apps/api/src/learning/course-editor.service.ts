import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  EditorCreateCourseDto,
  EditorUpdateCourseDto,
  SaveLessonDto,
  SaveSectionDto,
} from './dto/course-editor.dto.js';
import { normalizeLessonContent } from './lesson-content.js';

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'course';
}

function safeJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function safeJsonObjects(
  value: string | null | undefined,
): Array<{ question: string; answer: string }> {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { question: unknown; answer: unknown } =>
          Boolean(item) && typeof item === 'object',
      )
      .map((item) => ({
        question: typeof item.question === 'string' ? item.question : '',
        answer: typeof item.answer === 'string' ? item.answer : '',
      }))
      .filter((item) => item.question.trim() && item.answer.trim());
  } catch {
    return [];
  }
}

@Injectable()
export class CourseEditorService {
  constructor(private readonly database: DatabaseService) {}

  async getMyCourses(user: AuthenticatedUser) {
    this.assertInstructor(user);
    return this.database.orm.public.Course.where({
      instructorId: user.id,
    })
      .orderBy((course) => course.updatedAt.desc())
      .limit(100)
      .all();
  }

  async getInstructorDashboard(user: AuthenticatedUser) {
    this.assertInstructor(user);
    const courses = await this.getMyCourses(user);
    const courseIds = courses.map((course) => course.id);

    let enrolments: Array<{
      learnerId: string;
      status: string;
      courseId: string;
    }> = [];
    let pendingGrading = 0;

    if (courseIds.length > 0) {
      const [allEnrolments, assignments] = await Promise.all([
        this.database.orm.public.Enrolment.select(
          'learnerId',
          'status',
          'courseId',
        ).all(),
        this.database.orm.public.Assignment.select('id', 'courseId').all(),
      ]);

      const courseIdSet = new Set(courseIds);
      enrolments = allEnrolments.filter((enrolment) =>
        courseIdSet.has(enrolment.courseId),
      );

      const assignmentIds = new Set(
        assignments
          .filter((assignment) => courseIdSet.has(assignment.courseId))
          .map((assignment) => assignment.id),
      );
      if (assignmentIds.size > 0) {
        const submissions =
          await this.database.orm.public.AssignmentSubmission.select(
            'assignmentId',
            'gradedAt',
          ).all();
        pendingGrading = submissions.filter(
          (sub) => assignmentIds.has(sub.assignmentId) && !sub.gradedAt,
        ).length;
      }
    }

    const uniqueLearners = new Set(
      enrolments
        .filter((e) => e.status === 'ACTIVE' || e.status === 'COMPLETED')
        .map((e) => e.learnerId),
    ).size;

    return {
      courses,
      stats: {
        totalCourses: courses.length,
        published: courses.filter((c) => c.status === 'PUBLISHED').length,
        pendingReview: courses.filter(
          (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW',
        ).length,
        learners: uniqueLearners,
        completions: enrolments.filter((e) => e.status === 'COMPLETED').length,
        pendingGrading,
      },
    };
  }

  async createCourse(user: AuthenticatedUser, input: EditorCreateCourseDto) {
    this.assertInstructor(user);

    const baseSlug = slugify(input.title);
    const existingSlug = await this.database.orm.public.Course.select('id')
      .where({ slug: baseSlug })
      .first();
    const slug = existingSlug
      ? `${baseSlug}-${Date.now().toString(36)}`
      : baseSlug;

    const course = await this.database.orm.public.Course.create({
      instructorId: user.id,
      categoryId: input.categoryId || null,
      title: input.title.trim(),
      slug,
      shortDescription: input.shortDescription?.trim() || null,
      description: input.description?.trim() || input.title.trim(),
      difficulty: input.difficulty,
      language: input.language?.trim() || 'English',
      thumbnailUrl: input.thumbnailUrl?.trim() || null,
      objectives: JSON.stringify(input.objectives ?? []),
      prerequisites: JSON.stringify(input.prerequisites ?? []),
      targetAudience: input.targetAudience?.trim() || null,
      faqs: JSON.stringify(input.faqs ?? []),
      grantsCertificate: input.grantsCertificate ?? false,
      estimatedDuration: input.estimatedDuration ?? 0,
      price: Math.max(0, Math.round(input.price ?? 0)),
      currency: input.currency?.trim() || 'KES',
      status: 'DRAFT',
    });

    await this.audit(
      user,
      'COURSE_CREATED',
      'Course',
      course.id,
      `Created course "${course.title}"`,
    );

    return course;
  }

  async updateCourseDetails(
    user: AuthenticatedUser,
    courseId: string,
    input: EditorUpdateCourseDto,
  ) {
    const course = await this.assertCourseOwner(user, courseId);
    if (course.status === 'SUSPENDED' || course.status === 'ARCHIVED') {
      throw new BadRequestException(
        'Suspended or archived courses cannot be edited.',
      );
    }

    if (typeof input.price === 'number' && input.price < 0) {
      throw new BadRequestException('Course price cannot be negative.');
    }

    let slug = course.slug;
    if (input.title && input.title.trim() !== course.title) {
      const candidate = slugify(input.title);
      const conflict = await this.database.orm.public.Course.select('id')
        .where({ slug: candidate })
        .first();
      slug =
        conflict && conflict.id !== course.id
          ? `${candidate}-${Date.now().toString(36)}`
          : candidate;
    }

    const updated = await this.database.orm.public.Course.where({
      id: course.id,
    }).update({
      ...(input.title !== undefined
        ? { title: input.title.trim(), slug }
        : {}),
      ...(input.difficulty !== undefined
        ? { difficulty: input.difficulty }
        : {}),
      ...(input.shortDescription !== undefined
        ? { shortDescription: input.shortDescription.trim() || null }
        : {}),
      ...(input.description !== undefined
        ? { description: input.description.trim() }
        : {}),
      ...(input.categoryId !== undefined
        ? { categoryId: input.categoryId || null }
        : {}),
      ...(input.language !== undefined
        ? { language: input.language.trim() || 'English' }
        : {}),
      ...(input.objectives !== undefined
        ? { objectives: JSON.stringify(input.objectives) }
        : {}),
      ...(input.prerequisites !== undefined
        ? { prerequisites: JSON.stringify(input.prerequisites) }
        : {}),
      ...(input.targetAudience !== undefined
        ? { targetAudience: input.targetAudience.trim() || null }
        : {}),
      ...(input.faqs !== undefined
        ? { faqs: JSON.stringify(input.faqs) }
        : {}),
      ...(input.grantsCertificate !== undefined
        ? { grantsCertificate: input.grantsCertificate }
        : {}),
      ...(input.estimatedDuration !== undefined
        ? { estimatedDuration: input.estimatedDuration }
        : {}),
      ...(input.price !== undefined
        ? { price: Math.round(input.price) }
        : {}),
      ...(input.currency !== undefined
        ? { currency: input.currency.trim() || 'KES' }
        : {}),
      ...(input.thumbnailUrl !== undefined
        ? { thumbnailUrl: input.thumbnailUrl.trim() || null }
        : {}),
    });

    await this.audit(
      user,
      'COURSE_UPDATED',
      'Course',
      course.id,
      `Updated course "${updated?.title ?? course.title}"`,
    );

    return updated;
  }

  async submitForReview(user: AuthenticatedUser, courseId: string) {
    const course = await this.assertCourseOwner(user, courseId);
    if (course.status !== 'DRAFT' && course.status !== 'REJECTED') {
      throw new BadRequestException(
        'Only draft or rejected courses can be submitted for review.',
      );
    }

    const [sections, lessons] = await Promise.all([
      this.database.orm.public.CourseSection.select('id')
        .where({ courseId: course.id })
        .all(),
      this.database.orm.public.Lesson.select('id')
        .where({ courseId: course.id })
        .all(),
    ]);

    if (sections.length === 0 || lessons.length === 0) {
      throw new BadRequestException(
        'Add at least one section and one lesson before submitting for review.',
      );
    }

    if (!course.shortDescription?.trim()) {
      throw new BadRequestException(
        'Add a short description before submitting for review.',
      );
    }

    const updated = await this.database.orm.public.Course.where({
      id: course.id,
    }).update({
      status: 'SUBMITTED',
      submittedAt: new Date(),
    });

    const admins = await this.database.orm.public.User.select('id')
      .where({ role: 'ADMIN' })
      .all();
    await Promise.all(
      admins.map((admin) =>
        this.database.orm.public.Notification.create({
          userId: admin.id,
          title: 'Course submitted for review',
          body: `"${course.title}" is ready for moderation.`,
          type: 'COURSE_SUBMITTED',
          link: '/admin/courses',
        }),
      ),
    );

    await this.audit(
      user,
      'COURSE_SUBMITTED',
      'Course',
      course.id,
      `Submitted course "${course.title}" for review`,
    );

    return updated;
  }

  async publishCourse(user: AuthenticatedUser, courseId: string) {
    const course = await this.assertCourseOwner(user, courseId);
    if (course.status !== 'APPROVED' && user.role !== 'ADMIN') {
      throw new BadRequestException(
        'Course must be approved before publishing.',
      );
    }

    const updated = await this.database.orm.public.Course.where({
      id: course.id,
    }).update({
      status: 'PUBLISHED',
      publishedAt: course.publishedAt ?? new Date(),
    });

    await this.audit(
      user,
      'COURSE_PUBLISHED',
      'Course',
      course.id,
      `Published course "${course.title}"`,
    );

    return updated;
  }

  async archiveCourse(user: AuthenticatedUser, courseId: string) {
    const course = await this.assertCourseOwner(user, courseId);
    const updated = await this.database.orm.public.Course.where({
      id: course.id,
    }).update({
      status: 'ARCHIVED',
    });

    await this.audit(
      user,
      'COURSE_ARCHIVED',
      'Course',
      course.id,
      `Archived course "${course.title}"`,
    );

    return updated;
  }

  async getCourseForEditor(user: AuthenticatedUser, courseId: string) {
    const course = await this.assertCourseOwner(user, courseId);
    const [sections, lessons] = await Promise.all([
      this.database.orm.public.CourseSection.where({ courseId: course.id })
        .orderBy((section) => section.position.asc())
        .all(),
      this.database.orm.public.Lesson.where({ courseId: course.id })
        .orderBy((lesson) => lesson.position.asc())
        .all(),
    ]);

    return {
      course: {
        ...course,
        objectives: safeJsonArray(course.objectives),
        prerequisites: safeJsonArray(course.prerequisites),
        faqs: safeJsonObjects(course.faqs),
      },
      sections: sections.map((section) => ({
        ...section,
        lessons: lessons.filter((lesson) => lesson.sectionId === section.id),
      })),
    };
  }

  async saveSection(
    user: AuthenticatedUser,
    courseId: string,
    input: SaveSectionDto,
  ) {
    await this.assertCourseOwner(user, courseId);

    if (input.sectionId) {
      const existing = await this.database.orm.public.CourseSection.where({
        id: input.sectionId,
        courseId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Section not found.');
      }

      return this.database.orm.public.CourseSection.where({
        id: existing.id,
      }).update({
        title: input.title.trim(),
        description: input.description?.trim() ?? existing.description,
        position: input.position ?? existing.position,
      });
    }

    const count = (
      await this.database.orm.public.CourseSection.select('id')
        .where({ courseId })
        .all()
    ).length;

    return this.database.orm.public.CourseSection.create({
      courseId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      position: input.position ?? count,
    });
  }

  async deleteSection(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
  ) {
    await this.assertCourseOwner(user, courseId);
    const section = await this.database.orm.public.CourseSection.where({
      id: sectionId,
      courseId,
    }).first();
    if (!section) {
      throw new NotFoundException('Section not found.');
    }

    await this.database.orm.public.Lesson.where({ sectionId }).delete();
    await this.database.orm.public.CourseSection.where({
      id: sectionId,
    }).delete();
    await this.syncCourseStats(courseId);

    return { success: true };
  }

  async reorderSections(user: AuthenticatedUser, courseId: string, ids: string[]) {
    await this.assertCourseOwner(user, courseId);
    const sections = await this.database.orm.public.CourseSection.select('id')
      .where({ courseId })
      .all();
    this.assertExactOrder(ids, sections.map((section) => section.id));
    await Promise.all(ids.map((id, position) =>
      this.database.orm.public.CourseSection.where({ id, courseId }).update({ position }),
    ));
    return { success: true };
  }

  async reorderLessons(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    ids: string[],
  ) {
    await this.assertCourseOwner(user, courseId);
    const section = await this.database.orm.public.CourseSection.select('id')
      .where({ id: sectionId, courseId })
      .first();
    if (!section) throw new NotFoundException('Section not found.');
    const lessons = await this.database.orm.public.Lesson.select('id')
      .where({ courseId, sectionId })
      .all();
    this.assertExactOrder(ids, lessons.map((lesson) => lesson.id));
    await Promise.all(ids.map((id, position) =>
      this.database.orm.public.Lesson.where({ id, courseId, sectionId }).update({ position }),
    ));
    return { success: true };
  }

  private assertExactOrder(ids: string[], existingIds: string[]) {
    if (
      ids.length !== existingIds.length ||
      ids.some((id) => !existingIds.includes(id))
    ) {
      throw new BadRequestException('The new order is invalid. Please refresh and try again.');
    }
  }

  async saveLesson(
    user: AuthenticatedUser,
    courseId: string,
    input: SaveLessonDto,
  ) {
    await this.assertCourseOwner(user, courseId);
    const section = await this.database.orm.public.CourseSection.where({
      id: input.sectionId,
      courseId,
    }).first();
    if (!section) {
      throw new NotFoundException('Section not found in this course.');
    }

    const normalizedContent =
      input.content !== undefined
        ? normalizeLessonContent(input.content)
        : undefined;

    let refId: string | null | undefined;
    if (input.refId !== undefined) {
      const trimmed = input.refId.trim();
      if (!trimmed) {
        refId = null;
      } else {
        const [assessment, assignment] = await Promise.all([
          this.database.orm.public.Assessment.select('id')
            .where({ id: trimmed, courseId })
            .first(),
          this.database.orm.public.Assignment.select('id')
            .where({ id: trimmed, courseId })
            .first(),
        ]);
        if (!assessment && !assignment) {
          throw new BadRequestException(
            'The referenced assessment or assignment does not exist in this course.',
          );
        }
        refId = trimmed;
      }
    }

    let saved;
    if (input.lessonId) {
      const existing = await this.database.orm.public.Lesson.where({
        id: input.lessonId,
        courseId,
        sectionId: input.sectionId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Lesson not found in this section.');
      }

      saved = await this.database.orm.public.Lesson.where({
        id: existing.id,
      }).update({
        title: input.title.trim(),
        type: input.type,
        content:
          normalizedContent !== undefined
            ? normalizedContent
            : existing.content,
        mediaUrl: input.mediaUrl ?? existing.mediaUrl,
        externalUrl: input.externalUrl ?? existing.externalUrl,
        durationMinutes: input.durationMinutes ?? existing.durationMinutes,
        refId: refId !== undefined ? refId : existing.refId,
        position: input.position ?? existing.position,
        isFreePreview: input.isFreePreview ?? existing.isFreePreview,
        isMandatory: input.isMandatory ?? existing.isMandatory,
      });
    } else {
      const count = (
        await this.database.orm.public.Lesson.select('id')
          .where({ sectionId: input.sectionId })
          .all()
      ).length;
      saved = await this.database.orm.public.Lesson.create({
        courseId,
        sectionId: input.sectionId,
        title: input.title.trim(),
        type: input.type,
        content: normalizedContent,
        mediaUrl: input.mediaUrl ?? null,
        externalUrl: input.externalUrl ?? null,
        durationMinutes: input.durationMinutes ?? 0,
        refId: refId ?? null,
        position: input.position ?? count,
        isFreePreview: input.isFreePreview ?? false,
        isMandatory: input.isMandatory ?? true,
      });
    }

    await this.syncCourseStats(courseId);
    return saved;
  }

  async deleteLesson(
    user: AuthenticatedUser,
    courseId: string,
    lessonId: string,
  ) {
    await this.assertCourseOwner(user, courseId);
    const lesson = await this.database.orm.public.Lesson.where({
      id: lessonId,
      courseId,
    }).first();
    if (!lesson) {
      throw new NotFoundException('Lesson not found.');
    }

    await this.database.orm.public.Lesson.where({ id: lessonId }).delete();
    await this.syncCourseStats(courseId);

    return { success: true };
  }

  async deleteCourse(user: AuthenticatedUser, courseId: string) {
    const course = await this.assertCourseOwner(user, courseId);
    if (course.status !== 'DRAFT') {
      throw new BadRequestException('Only draft courses can be deleted.');
    }

    await this.database.orm.public.Lesson.where({ courseId }).delete();
    await this.database.orm.public.CourseSection.where({ courseId }).delete();
    await this.database.orm.public.Course.where({ id: courseId }).delete();
    await this.audit(
      user,
      'COURSE_DELETED',
      'Course',
      courseId,
      `Deleted draft course "${course.title}"`,
    );

    return { success: true };
  }

  private async syncCourseStats(courseId: string): Promise<void> {
    const lessons = await this.database.orm.public.Lesson.select(
      'durationMinutes',
    )
      .where({ courseId })
      .all();

    const estimatedDuration = lessons.reduce(
      (sum, lesson) => sum + (lesson.durationMinutes || 0),
      0,
    );

    await this.database.orm.public.Course.where({ id: courseId }).update({
      lessonCount: lessons.length,
      estimatedDuration,
    });
  }

  private assertInstructor(user: AuthenticatedUser): void {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }
  }

  private async assertCourseOwner(user: AuthenticatedUser, courseId: string) {
    this.assertInstructor(user);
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
