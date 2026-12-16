import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  CreateDiscussionPostDto,
  MarkNotificationsReadDto,
  ReportContentDto,
  UpdateCourseReviewDto,
} from './engagement.dto.js';

@Injectable()
export class EngagementService {
  constructor(private readonly database: DatabaseService) {}

  async updateReview(
    user: AuthenticatedUser,
    reviewId: string,
    input: UpdateCourseReviewDto,
  ) {
    const review = await this.database.orm.public.CourseReview.where({
      id: reviewId,
    }).first();
    if (!review) {
      throw new NotFoundException('Review not found.');
    }
    if (review.learnerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('You can only edit your own review.');
    }

    const updated = await this.database.orm.public.CourseReview.where({
      id: review.id,
    }).update({
      ...(input.rating !== undefined
        ? { rating: Math.round(input.rating) }
        : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.body !== undefined ? { body: input.body.trim() } : {}),
    });

    await this.refreshCourseRating(review.courseId);
    return updated;
  }

  async deleteReview(user: AuthenticatedUser, reviewId: string) {
    const review = await this.database.orm.public.CourseReview.where({
      id: reviewId,
    }).first();
    if (!review) {
      throw new NotFoundException('Review not found.');
    }
    if (review.learnerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('You can only delete your own review.');
    }

    await this.database.orm.public.CourseReview.where({
      id: review.id,
    }).delete();
    await this.refreshCourseRating(review.courseId);
    return { success: true };
  }

  async listDiscussion(
    user: AuthenticatedUser,
    courseId: string,
    lessonId?: string,
  ) {
    await this.requireCourseInteraction(user, courseId);

    const posts = await this.database.orm.public.DiscussionPost.where({
      courseId,
      status: 'VISIBLE',
      ...(lessonId ? { lessonId } : {}),
    })
      .orderBy((post) => post.createdAt.asc())
      .limit(200)
      .all();

    const roots = posts.filter((post) => !post.parentId);
    return roots.map((post) => ({
      ...post,
      isMine: post.authorId === user.id,
      replies: posts
        .filter((reply) => reply.parentId === post.id)
        .map((reply) => ({ ...reply, isMine: reply.authorId === user.id })),
    }));
  }

  async createDiscussionPost(
    user: AuthenticatedUser,
    courseId: string,
    input: CreateDiscussionPostDto,
  ) {
    const access = await this.requireCourseInteraction(user, courseId);

    let parent = null;
    if (input.parentId) {
      parent = await this.database.orm.public.DiscussionPost.where({
        id: input.parentId,
        courseId,
      }).first();
      if (!parent) {
        throw new NotFoundException(
          'The question you replied to was not found.',
        );
      }
      if (parent.parentId) {
        throw new BadRequestException(
          'Replies are one level deep — reply to the original question.',
        );
      }
    }

    const post = await this.database.orm.public.DiscussionPost.create({
      courseId,
      lessonId: input.lessonId || parent?.lessonId || null,
      parentId: input.parentId || null,
      body: input.body.trim(),
      authorId: user.id,
      authorName: user.fullName,
      authorRole: access.role,
      status: 'VISIBLE',
    });

    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    const targetUserId = parent ? parent.authorId : course?.instructorId;
    if (targetUserId && targetUserId !== user.id) {
      await this.database.orm.public.Notification.create({
        userId: targetUserId,
        title: parent
          ? 'New reply to your question'
          : 'New question in your course',
        body: `${user.fullName} posted in "${course?.title ?? 'a course'}".`,
        type: 'DISCUSSION_REPLY',
        link: input.lessonId
          ? `/learn/${courseId}/${input.lessonId}`
          : `/learn/${courseId}`,
      });
    }

    return {
      ...post,
      isMine: true,
      replies: [],
    };
  }

  async deleteDiscussionPost(user: AuthenticatedUser, postId: string) {
    const post = await this.database.orm.public.DiscussionPost.where({
      id: postId,
    }).first();
    if (!post) {
      throw new NotFoundException('Post not found.');
    }

    const course = await this.database.orm.public.Course.select(
      'id',
      'instructorId',
    )
      .where({ id: post.courseId })
      .first();

    const isOwner = post.authorId === user.id;
    const isCourseInstructor = course?.instructorId === user.id;
    if (!isOwner && !isCourseInstructor && user.role !== 'ADMIN') {
      throw new ForbiddenException('You cannot delete this post.');
    }

    await this.database.orm.public.DiscussionPost.where({
      parentId: post.id,
    }).delete();
    await this.database.orm.public.DiscussionPost.where({
      id: post.id,
    }).delete();

    return { success: true };
  }

  async reportContent(user: AuthenticatedUser, input: ReportContentDto) {
    const report = await this.database.orm.public.ContentReport.create({
      contentType: input.contentType,
      contentId: input.contentId,
      courseId: input.courseId || null,
      reporterId: user.id,
      reason: input.reason.trim(),
      details: input.details?.trim() ?? '',
      status: 'OPEN',
    });

    if (input.contentType === 'review') {
      await this.database.orm.public.CourseReview.where({
        id: input.contentId,
      })
        .update({ status: 'FLAGGED' })
        .catch(() => null);
    }
    if (input.contentType === 'discussion') {
      await this.database.orm.public.DiscussionPost.where({
        id: input.contentId,
      })
        .update({ status: 'FLAGGED' })
        .catch(() => null);
    }

    const admins = await this.database.orm.public.User.select('id')
      .where({ role: 'ADMIN' })
      .all();
    await Promise.all([
      ...admins.map((admin) =>
        this.database.orm.public.Notification.create({
          userId: admin.id,
          title: 'Content reported',
          body: `${user.fullName} reported ${input.contentType}: ${input.reason}.`,
          type: 'CONTENT_REPORTED',
          link: '/admin/moderation',
        }),
      ),
      this.database.orm.public.AuditLog.create({
        actorId: user.id,
        actorEmail: user.email,
        action: 'CONTENT_REPORTED',
        entityType: 'ContentReport',
        entityId: report.id,
        summary: `Reported ${input.contentType} (${input.contentId})`,
      }),
    ]);

    return report;
  }

  async listMyNotifications(user: AuthenticatedUser) {
    const items = await this.database.orm.public.Notification.where({
      userId: user.id,
    })
      .orderBy((item) => item.createdAt.desc())
      .limit(60)
      .all();

    return {
      items,
      unread: items.filter((item) => !item.read).length,
    };
  }

  async markNotificationsRead(
    user: AuthenticatedUser,
    input: MarkNotificationsReadDto,
  ) {
    if (input.all) {
      await this.database.orm.public.Notification.where({
        userId: user.id,
        read: false,
      }).update({ read: true });
      return { success: true };
    }

    if (!input.notificationId) {
      throw new BadRequestException('No notification selected.');
    }

    await this.database.orm.public.Notification.where({
      id: input.notificationId,
      userId: user.id,
    }).update({ read: true });
    return { success: true };
  }

  async markUnreadSince(user: AuthenticatedUser, since: string) {
    const sinceDate = new Date(since);
    if (Number.isNaN(sinceDate.getTime())) {
      throw new BadRequestException('The sync time is invalid. Please refresh and try again.');
    }

    const unread = await this.database.orm.public.Notification.where({
      userId: user.id,
      read: false,
    }).all();

    const targetIds = unread
      .filter((item) => item.createdAt.getTime() >= sinceDate.getTime())
      .map((item) => item.id);

    await Promise.all(
      targetIds.map((id) =>
        this.database.orm.public.Notification.where({ id }).update({
          read: true,
        }),
      ),
    );

    return { success: true, at: new Date().toISOString() };
  }

  private async refreshCourseRating(courseId: string) {
    const reviews = await this.database.orm.public.CourseReview.select('rating')
      .where({ courseId, status: 'PUBLISHED' })
      .all();
    const rating = reviews.length
      ? Math.round(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10,
        ) / 10
      : 0;
    await this.database.orm.public.Course.where({ id: courseId }).update({
      rating,
      reviewCount: reviews.length,
    });
  }

  private async requireCourseInteraction(
    user: AuthenticatedUser,
    courseId: string,
  ) {
    const course = await this.database.orm.public.Course.select(
      'id',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    if (user.role === 'ADMIN') {
      return { role: 'admin' };
    }
    if (course.instructorId === user.id) {
      return { role: 'instructor' };
    }

    const enrolment = await this.database.orm.public.Enrolment.select(
      'id',
      'status',
    )
      .where({ learnerId: user.id, courseId })
      .first();
    if (
      enrolment &&
      (enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED')
    ) {
      return { role: 'learner' };
    }

    throw new ForbiddenException(
      'Enrol in this course to join the discussion.',
    );
  }
}
