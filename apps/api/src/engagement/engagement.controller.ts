import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import {
  CreateDiscussionPostDto,
  MarkNotificationsReadDto,
  MarkUnreadSinceDto,
  ReportContentDto,
  UpdateCourseReviewDto,
} from './engagement.dto.js';
import { EngagementService } from './engagement.service.js';

@Controller('engagement')
@UseGuards(JwtAuthGuard)
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  @Patch('reviews/:reviewId')
  updateReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId') reviewId: string,
    @Body() input: UpdateCourseReviewDto,
  ) {
    return this.engagement.updateReview(user, reviewId, input);
  }

  @Delete('reviews/:reviewId')
  deleteReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId') reviewId: string,
  ) {
    return this.engagement.deleteReview(user, reviewId);
  }

  @Get('courses/:courseId/discussions')
  listDiscussion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.engagement.listDiscussion(user, courseId, lessonId);
  }

  @Post('courses/:courseId/discussions')
  createDiscussionPost(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: CreateDiscussionPostDto,
  ) {
    return this.engagement.createDiscussionPost(user, courseId, input);
  }

  @Delete('discussions/:postId')
  deleteDiscussionPost(
    @CurrentUser() user: AuthenticatedUser,
    @Param('postId') postId: string,
  ) {
    return this.engagement.deleteDiscussionPost(user, postId);
  }

  @Post('reports')
  reportContent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: ReportContentDto,
  ) {
    return this.engagement.reportContent(user, input);
  }

  @Get('notifications')
  listMyNotifications(@CurrentUser() user: AuthenticatedUser) {
    return this.engagement.listMyNotifications(user);
  }

  @Post('notifications/read')
  markNotificationsRead(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: MarkNotificationsReadDto,
  ) {
    return this.engagement.markNotificationsRead(user, input);
  }

  @Post('notifications/read-since')
  markUnreadSince(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: MarkUnreadSinceDto,
  ) {
    return this.engagement.markUnreadSince(user, input.since);
  }
}
