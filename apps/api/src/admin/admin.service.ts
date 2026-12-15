import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import {
  cacheGet,
  cacheSet,
  escapeLikePattern,
  type CacheEntry,
} from '../common/search-cache.js';
import { DatabaseService } from '../database/db.service.js';
import { pool } from '../prisma/db.js';
import type {
  ModerateCourseDto,
  ModerateDiscussionDto,
  ModerateReviewDto,
  ResolveReportDto,
  ReviewInstructorApplicationDto,
  SaveCategoryDto,
  SavePlatformSettingDto,
  SetEnrolmentStatusDto,
  SetUserRoleDto,
  SetUserStatusDto,
} from './admin.dto.js';

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'category';
}

const USER_SUGGESTION_CACHE_TTL_MS = 60_000;
const USER_SUGGESTION_CACHE_MAX = 200;

@Injectable()
export class AdminService {
  private readonly userSuggestionCache = new Map<
    string,
    CacheEntry<{ items: unknown[] }>
  >();

  constructor(private readonly database: DatabaseService) {}

  async userSuggestions(rawQuery: string | undefined) {
    const q = rawQuery?.trim().slice(0, 80) ?? '';
    if (q.length < 2) {
      return { items: [] };
    }

    const cacheKey = q.toLowerCase();
    const cached = cacheGet(this.userSuggestionCache, cacheKey);
    if (cached) {
      return cached;
    }

    const pattern = `%${escapeLikePattern(q)}%`;
    const { rows } = await pool.query(
      `SELECT u."id", u."fullName", u."email", u."role", u."accountStatus"
       FROM "User" u
       WHERE u."fullName" ILIKE $1 OR u."email" ILIKE $1
       ORDER BY u."createdAt" DESC
       LIMIT 6`,
      [pattern],
    );

    const result = { items: rows };
    cacheSet(
      this.userSuggestionCache,
      cacheKey,
      result,
      USER_SUGGESTION_CACHE_TTL_MS,
      USER_SUGGESTION_CACHE_MAX,
    );
    return result;
  }

  async getOverview() {
    const [
      users,
      applications,
      courses,
      enrolments,
      payments,
      openReports,
    ] = await Promise.all([
      this.database.orm.public.User.select(
        'id',
        'role',
        'accountStatus',
      ).all(),
      this.database.orm.public.InstructorApplication.select(
        'id',
        'status',
      ).all(),
      this.database.orm.public.Course.select('id', 'status').all(),
      this.database.orm.public.Enrolment.select('id', 'status').all(),
      this.database.orm.public.Payment.select('id', 'status', 'amount').all(),
      this.database.orm.public.ContentReport.select('id')
        .where({ status: 'OPEN' })
        .all(),
    ]);

    return {
      users: {
        total: users.length,
        admins: users.filter((u) => u.role === 'ADMIN').length,
        instructors: users.filter((u) => u.role === 'INSTRUCTOR').length,
        suspended: users.filter((u) => u.accountStatus !== 'ACTIVE').length,
      },
      instructorApplications: {
        pending: applications.filter(
          (a) => a.status === 'PENDING' || a.status === 'UNDER_REVIEW',
        ).length,
      },
      courses: {
        total: courses.length,
        published: courses.filter((c) => c.status === 'PUBLISHED').length,
        submitted: courses.filter(
          (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW',
        ).length,
      },
      enrolments: {
        active: enrolments.filter((e) => e.status === 'ACTIVE').length,
        completed: enrolments.filter((e) => e.status === 'COMPLETED').length,
      },
      payments: {
        successfulVolume: payments
          .filter((p) => p.status === 'SUCCESSFUL')
          .reduce((sum, p) => sum + p.amount, 0),
        pendingCount: payments.filter((p) => p.status === 'PENDING').length,
        failedCount: payments.filter(
          (p) => p.status === 'FAILED' || p.status === 'CANCELLED',
        ).length,
      },
      moderation: {
        openReports: openReports.length,
      },
    };
  }

  async listUsers(q?: string, role?: string) {
    const users = await this.database.orm.public.User.select(
      'id',
      'email',
      'fullName',
      'role',
      'accountStatus',
      'emailVerified',
      'createdAt',
    )
      .orderBy((u) => u.createdAt.desc())
      .limit(200)
      .all();

    const search = q?.trim().toLowerCase() ?? '';
    return users
      .filter((u) => {
        if (role && role !== 'all' && u.role !== role.toUpperCase()) {
          return false;
        }
        if (search) {
          const hay = `${u.fullName} ${u.email}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .slice(0, 100);
  }

  async setUserRole(
    admin: AuthenticatedUser,
    userId: string,
    input: SetUserRoleDto,
  ) {
    if (userId === admin.id && input.role !== 'ADMIN') {
      throw new BadRequestException('You cannot remove your own admin role.');
    }

    const target = await this.database.orm.public.User.select('id', 'email')
      .where({ id: userId })
      .first();
    if (!target) {
      throw new NotFoundException('User not found.');
    }

    const updated = await this.database.orm.public.User.where({
      id: userId,
    }).update({ role: input.role });

    await this.audit(
      admin,
      'USER_ROLE_CHANGED',
      'User',
      userId,
      `Set role for ${target.email} to ${input.role}`,
    );

    return updated;
  }

  async setUserStatus(
    admin: AuthenticatedUser,
    userId: string,
    input: SetUserStatusDto,
  ) {
    if (userId === admin.id && input.status !== 'ACTIVE') {
      throw new BadRequestException('You cannot suspend your own account.');
    }

    const target = await this.database.orm.public.User.select('id', 'email')
      .where({ id: userId })
      .first();
    if (!target) {
      throw new NotFoundException('User not found.');
    }

    const updated = await this.database.orm.public.User.where({
      id: userId,
    }).update({ accountStatus: input.status });

    await Promise.all([
      this.database.orm.public.Notification.create({
        userId,
        title: `Account ${input.status.toLowerCase()}`,
        body: `Your account status was updated to ${input.status.toLowerCase()}.`,
        type: 'ACCOUNT_STATUS',
      }),
      this.audit(
        admin,
        'USER_STATUS_CHANGED',
        'User',
        userId,
        `Set account status for ${target.email} to ${input.status}`,
      ),
    ]);

    return updated;
  }

  async listCourses(status?: string, limit = 50) {
    const courses = await this.database.orm.public.Course.orderBy((c) =>
      c.updatedAt.desc(),
    )
      .limit(200)
      .all();

    const instructors = await this.database.orm.public.User.select(
      'id',
      'fullName',
      'email',
    ).all();
    const instructorById = new Map(instructors.map((i) => [i.id, i]));

    const filtered =
      status && status !== 'all'
        ? courses.filter((c) => c.status === status.toUpperCase())
        : courses;

    return filtered.slice(0, Math.min(Math.max(limit, 1), 100)).map((c) => ({
      ...c,
      instructor: instructorById.get(c.instructorId) ?? null,
    }));
  }

  async moderateCourse(
    admin: AuthenticatedUser,
    courseId: string,
    input: ModerateCourseDto,
  ) {
    if (input.decision === 'REJECTED' && !input.note?.trim()) {
      throw new BadRequestException(
        'A moderation note is required when rejecting a course.',
      );
    }

    const course = await this.database.orm.public.Course.where({
      id: courseId,
    }).first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    const updated = await this.database.orm.public.Course.where({
      id: courseId,
    }).update({
      status: input.decision,
      moderationNote: input.note?.trim() ?? null,
      ...(input.decision === 'PUBLISHED' && !course.publishedAt
        ? { publishedAt: new Date() }
        : {}),
    });

    await Promise.all([
      this.database.orm.public.Notification.create({
        userId: course.instructorId,
        title: `Course ${input.decision.toLowerCase().replace('_', ' ')}`,
        body:
          input.note?.trim() ||
          `Your course "${course.title}" is now ${input.decision.toLowerCase().replace('_', ' ')}.`,
        type: 'COURSE_MODERATION',
        link: `/instructor/courses/${course.id}`,
      }),
      this.audit(
        admin,
        'COURSE_MODERATED',
        'Course',
        courseId,
        `Moderated "${course.title}" -> ${input.decision}`,
      ),
    ]);

    return updated;
  }

  async listCategories() {
    return this.database.orm.public.CourseCategory.orderBy((c) =>
      c.position.asc(),
    )
      .limit(100)
      .all();
  }

  async saveCategory(admin: AuthenticatedUser, input: SaveCategoryDto) {
    const slug = slugify(input.name);
    let saved;
    if (input.categoryId) {
      const existing = await this.database.orm.public.CourseCategory.where({
        id: input.categoryId,
      }).first();
      if (!existing) {
        throw new NotFoundException('Category not found.');
      }
      saved = await this.database.orm.public.CourseCategory.where({
        id: existing.id,
      }).update({
        name: input.name.trim(),
        slug,
        description: input.description?.trim() ?? existing.description,
        position: input.position ?? existing.position,
        isActive: input.isActive ?? existing.isActive,
      });
    } else {
      const count = (
        await this.database.orm.public.CourseCategory.select('id').all()
      ).length;
      saved = await this.database.orm.public.CourseCategory.create({
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
        position: input.position ?? count,
        isActive: input.isActive ?? true,
      });
    }

    await this.audit(
      admin,
      'CATEGORY_SAVED',
      'CourseCategory',
      saved?.id ?? slug,
      `Saved category "${input.name.trim()}"`,
    );

    return saved;
  }

  async deleteCategory(admin: AuthenticatedUser, categoryId: string) {
    const inUse = (
      await this.database.orm.public.Course.select('id')
        .where({ categoryId })
        .all()
    ).length;
    if (inUse > 0) {
      throw new BadRequestException(
        'Cannot delete a category that is assigned to existing courses.',
      );
    }

    await this.database.orm.public.CourseCategory.where({
      id: categoryId,
    }).delete();
    await this.audit(
      admin,
      'CATEGORY_DELETED',
      'CourseCategory',
      categoryId,
      `Deleted category ${categoryId}`,
    );

    return { success: true };
  }

  async listEnrolments(status?: string, limit = 50) {
    const all = await this.database.orm.public.Enrolment.orderBy((e) =>
      e.createdAt.desc(),
    )
      .limit(200)
      .all();

    const filtered =
      status && status !== 'all'
        ? all.filter((e) => e.status === status.toUpperCase())
        : all;

    const [courses, users] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title').all(),
      this.database.orm.public.User.select('id', 'fullName', 'email').all(),
    ]);
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const userById = new Map(users.map((u) => [u.id, u]));

    return filtered.slice(0, Math.min(Math.max(limit, 1), 100)).map((e) => ({
      ...e,
      course: courseById.get(e.courseId) ?? null,
      learner: userById.get(e.learnerId) ?? null,
    }));
  }

  async setEnrolmentStatus(
    admin: AuthenticatedUser,
    enrolmentId: string,
    input: SetEnrolmentStatusDto,
  ) {
    const enrolment = await this.database.orm.public.Enrolment.where({
      id: enrolmentId,
    }).first();
    if (!enrolment) {
      throw new NotFoundException('Enrolment not found.');
    }

    const updated = await this.database.orm.public.Enrolment.where({
      id: enrolmentId,
    }).update({
      status: input.status,
      ...(input.status === 'COMPLETED'
        ? { completedAt: new Date(), progressPercent: 100 }
        : {}),
    });

    await Promise.all([
      this.database.orm.public.Notification.create({
        userId: enrolment.learnerId,
        title: `Enrolment ${input.status.toLowerCase()}`,
        body:
          input.note?.trim() ||
          `Your course enrolment status is now ${input.status.toLowerCase()}.`,
        type: 'ENROLMENT_UPDATED',
        link: '/my-courses',
      }),
      this.audit(
        admin,
        'ENROLMENT_STATUS_CHANGED',
        'Enrolment',
        enrolmentId,
        `Set enrolment ${enrolmentId} to ${input.status}`,
      ),
    ]);

    return updated;
  }

  async listInstructorApplications(status?: string) {
    const allApps = await this.database.orm.public.InstructorApplication.orderBy(
      (a) => a.updatedAt.desc(),
    ).limit(100).all();

    const apps =
      status && status !== 'all'
        ? allApps.filter((a) => a.status === status.toUpperCase())
        : allApps;
    const users = await this.database.orm.public.User.select('id', 'email').all();
    const emailByUserId = new Map(users.map((user) => [user.id, user.email]));
    return apps.map((application) => ({
      ...application,
      email: emailByUserId.get(application.userId) ?? '',
    }));
  }

  async reviewInstructorApplication(
    admin: AuthenticatedUser,
    applicationId: string,
    input: ReviewInstructorApplicationDto,
  ) {
    if (input.decision === 'REJECTED' && !input.note?.trim()) {
      throw new BadRequestException(
        'A review note is required when rejecting an application.',
      );
    }

    const application =
      await this.database.orm.public.InstructorApplication.where({
        id: applicationId,
      }).first();
    if (!application) {
      throw new NotFoundException('Instructor application not found.');
    }

    const updated = await this.database.client.transaction(async (tx) => {
      const saved = await tx.orm.public.InstructorApplication.where({
        id: applicationId,
      }).update({
        status: input.decision,
        reviewNote: input.note?.trim() ?? null,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
      });

      if (input.decision === 'APPROVED') {
        await tx.orm.public.User.where({ id: application.userId }).update({
          role: 'INSTRUCTOR',
          expertise: application.expertise,
          bio: application.bio,
          phone: application.phone,
          avatarUrl: application.photoUrl,
        });
      } else if (input.decision === 'SUSPENDED') {
        await tx.orm.public.User.where({ id: application.userId }).update({
          role: 'STUDENT',
        });
      }

      await tx.orm.public.Notification.create({
        userId: application.userId,
        title: `Instructor application ${input.decision.toLowerCase().replace('_', ' ')}`,
        body:
          input.note?.trim() ||
          `Your instructor application status is now ${input.decision.toLowerCase().replace('_', ' ')}.`,
        type: 'INSTRUCTOR_APPLICATION',
        link: '/instructor/apply',
      });

      await tx.orm.public.AuditLog.create({
        actorId: admin.id,
        actorEmail: admin.email,
        action: 'INSTRUCTOR_APPLICATION_REVIEWED',
        entityType: 'InstructorApplication',
        entityId: applicationId,
        summary: `Reviewed instructor application (${input.decision})`,
      });

      return saved;
    });

    return updated;
  }

  async getModerationQueue() {
    const [reports, flaggedReviews, flaggedPosts] = await Promise.all([
      this.database.orm.public.ContentReport.where({ status: 'OPEN' })
        .orderBy((r) => r.createdAt.desc())
        .limit(50)
        .all(),
      this.database.orm.public.CourseReview.where({ status: 'FLAGGED' })
        .orderBy((r) => r.updatedAt.desc())
        .limit(50)
        .all(),
      this.database.orm.public.DiscussionPost.where({ status: 'FLAGGED' })
        .orderBy((p) => p.updatedAt.desc())
        .limit(50)
        .all(),
    ]);

    const [courses, users] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title').all(),
      this.database.orm.public.User.select('id', 'fullName').all(),
    ]);
    const courseById = new Map(courses.map((course) => [course.id, course.title]));
    const userById = new Map(users.map((user) => [user.id, user.fullName]));

    return {
      reports,
      flaggedReviews: flaggedReviews.map((review) => ({
        ...review,
        courseTitle: courseById.get(review.courseId) ?? '',
        learnerName: userById.get(review.learnerId) ?? '',
      })),
      flaggedPosts: flaggedPosts.map((post) => ({
        ...post,
        courseTitle: courseById.get(post.courseId) ?? '',
      })),
    };
  }

  async moderateReview(
    admin: AuthenticatedUser,
    reviewId: string,
    input: ModerateReviewDto,
  ) {
    const review = await this.database.orm.public.CourseReview.where({
      id: reviewId,
    }).first();
    if (!review) {
      throw new NotFoundException('Review not found.');
    }

    const updated = await this.database.orm.public.CourseReview.where({
      id: reviewId,
    }).update({ status: input.status });

    const published = await this.database.orm.public.CourseReview.select(
      'rating',
    )
      .where({ courseId: review.courseId, status: 'PUBLISHED' })
      .all();
    const rating = published.length
      ? Math.round(
          (published.reduce((sum, r) => sum + r.rating, 0) / published.length) *
            10,
        ) / 10
      : 0;

    await Promise.all([
      this.database.orm.public.Course.where({ id: review.courseId }).update({
        rating,
        reviewCount: published.length,
      }),
      this.audit(
        admin,
        'REVIEW_MODERATED',
        'CourseReview',
        reviewId,
        `Moderated review ${reviewId} -> ${input.status}`,
      ),
    ]);

    return updated;
  }

  async moderateDiscussion(
    admin: AuthenticatedUser,
    postId: string,
    input: ModerateDiscussionDto,
  ) {
    const updated = await this.database.orm.public.DiscussionPost.where({
      id: postId,
    }).update({ status: input.status });
    await this.audit(
      admin,
      'DISCUSSION_MODERATED',
      'DiscussionPost',
      postId,
      `Moderated post ${postId} -> ${input.status}`,
    );
    return updated;
  }

  async resolveReport(
    admin: AuthenticatedUser,
    reportId: string,
    input: ResolveReportDto,
  ) {
    const updated = await this.database.orm.public.ContentReport.where({
      id: reportId,
    }).update({
      status: input.status,
      resolutionNote: input.note?.trim() ?? null,
    });
    await this.audit(
      admin,
      'REPORT_RESOLVED',
      'ContentReport',
      reportId,
      `Resolved report ${reportId} -> ${input.status}`,
    );
    return updated;
  }

  async getAuditLogs(limit = 100) {
    return this.database.orm.public.AuditLog.orderBy((l) => l.createdAt.desc())
      .limit(Math.min(Math.max(limit, 1), 200))
      .all();
  }

  async getPlatformSettings() {
    return this.database.orm.public.PlatformSetting.orderBy((s) =>
      s.key.asc(),
    )
      .limit(100)
      .all();
  }

  async savePlatformSetting(
    admin: AuthenticatedUser,
    input: SavePlatformSettingDto,
  ) {
    const existing = input.settingId
      ? await this.database.orm.public.PlatformSetting.where({
          id: input.settingId,
        }).first()
      : await this.database.orm.public.PlatformSetting.where({
          key: input.key.trim(),
        }).first();

    const saved = existing
      ? await this.database.orm.public.PlatformSetting.where({
          id: existing.id,
        }).update({
          key: input.key.trim(),
          value: input.value,
          label: input.label?.trim() ?? existing.label,
          description: input.description?.trim() ?? existing.description,
        })
      : await this.database.orm.public.PlatformSetting.create({
          key: input.key.trim(),
          value: input.value,
          label: input.label?.trim() || null,
          description: input.description?.trim() || null,
        });

    await this.audit(
      admin,
      'SETTING_SAVED',
      'PlatformSetting',
      saved?.id ?? input.key,
      `Saved platform setting "${input.key.trim()}"`,
    );

    return saved;
  }

  async getAnalytics() {
    const [users, courses, enrolments, payments] = await Promise.all([
      this.database.orm.public.User.select('id').all(),
      this.database.orm.public.Course.select(
        'id',
        'title',
        'status',
        'enrolmentCount',
      ).all(),
      this.database.orm.public.Enrolment.select(
        'id',
        'courseId',
        'status',
      ).all(),
      this.database.orm.public.Payment.select(
        'id',
        'courseId',
        'amount',
        'status',
        'createdAt',
      )
        .where({ status: 'SUCCESSFUL' })
        .all(),
    ]);

    const courseMap = new Map(courses.map((c) => [c.id, c]));
    const byCourseMap = new Map<
      string,
      { courseId: string; title: string; learners: number; revenue: number }
    >();

    for (const enrolment of enrolments) {
      if (enrolment.status !== 'ACTIVE' && enrolment.status !== 'COMPLETED') {
        continue;
      }
      const course = courseMap.get(enrolment.courseId);
      const entry = byCourseMap.get(enrolment.courseId) ?? {
        courseId: enrolment.courseId,
        title: course?.title ?? 'Course',
        learners: 0,
        revenue: 0,
      };
      entry.learners += 1;
      byCourseMap.set(enrolment.courseId, entry);
    }

    for (const payment of payments) {
      const course = courseMap.get(payment.courseId);
      const entry = byCourseMap.get(payment.courseId) ?? {
        courseId: payment.courseId,
        title: course?.title ?? 'Course',
        learners: 0,
        revenue: 0,
      };
      entry.revenue += payment.amount;
      byCourseMap.set(payment.courseId, entry);
    }

    const monthlyMap = new Map<
      string,
      { month: string; volume: number; count: number }
    >();
    for (const payment of payments) {
      const month = payment.createdAt.toISOString().slice(0, 7);
      const entry = monthlyMap.get(month) ?? { month, volume: 0, count: 0 };
      entry.volume += payment.amount;
      entry.count += 1;
      monthlyMap.set(month, entry);
    }

    return {
      totals: {
        users: users.length,
        publishedCourses: courses.filter((c) => c.status === 'PUBLISHED').length,
        enrolments: enrolments.filter(
          (e) => e.status === 'ACTIVE' || e.status === 'COMPLETED',
        ).length,
        completed: enrolments.filter((e) => e.status === 'COMPLETED').length,
        revenue: payments.reduce((sum, p) => sum + p.amount, 0),
      },
      byCourse: Array.from(byCourseMap.values())
        .sort((a, b) => b.learners - a.learners)
        .slice(0, 10),
      monthly: Array.from(monthlyMap.values()).sort((a, b) =>
        a.month.localeCompare(b.month),
      ),
    };
  }

  private async audit(
    actor: AuthenticatedUser,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
  ): Promise<void> {
    await this.database.orm.public.AuditLog.create({
      actorId: actor.id,
      actorEmail: actor.email,
      action,
      entityType,
      entityId,
      summary,
    });
  }
}
