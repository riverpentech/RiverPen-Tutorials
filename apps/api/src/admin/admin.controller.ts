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

import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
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
import { AdminService } from './admin.service.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  getOverview() {
    return this.admin.getOverview();
  }

  @Get('users/suggestions')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  userSuggestions(@Query('q') q?: string) {
    return this.admin.userSuggestions(q);
  }

  @Get('users')
  listUsers(@Query('q') q?: string, @Query('role') role?: string) {
    return this.admin.listUsers(q, role);
  }

  @Post('users/:userId/role')
  setUserRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Body() input: SetUserRoleDto,
  ) {
    return this.admin.setUserRole(user, userId, input);
  }

  @Post('users/:userId/status')
  setUserStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Body() input: SetUserStatusDto,
  ) {
    return this.admin.setUserStatus(user, userId, input);
  }

  @Get('courses')
  listCourses(@Query('status') status?: string, @Query('limit') limit?: string) {
    return this.admin.listCourses(status, limit ? Number(limit) : undefined);
  }

  @Post('courses/:courseId/moderate')
  moderateCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: ModerateCourseDto,
  ) {
    return this.admin.moderateCourse(user, courseId, input);
  }

  @Get('categories')
  listCategories() {
    return this.admin.listCategories();
  }

  @Post('categories')
  saveCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: SaveCategoryDto,
  ) {
    return this.admin.saveCategory(user, input);
  }

  @Delete('categories/:categoryId')
  deleteCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('categoryId') categoryId: string,
  ) {
    return this.admin.deleteCategory(user, categoryId);
  }

  @Get('enrolments')
  listEnrolments(
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    return this.admin.listEnrolments(
      status,
      limit ? Number(limit) : undefined,
    );
  }

  @Patch('enrolments/:enrolmentId/status')
  setEnrolmentStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrolmentId') enrolmentId: string,
    @Body() input: SetEnrolmentStatusDto,
  ) {
    return this.admin.setEnrolmentStatus(user, enrolmentId, input);
  }

  @Get('instructor-applications')
  listInstructorApplications(@Query('status') status?: string) {
    return this.admin.listInstructorApplications(status);
  }

  @Post('instructor-applications/:applicationId/review')
  reviewInstructorApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('applicationId') applicationId: string,
    @Body() input: ReviewInstructorApplicationDto,
  ) {
    return this.admin.reviewInstructorApplication(user, applicationId, input);
  }

  @Get('moderation')
  getModerationQueue() {
    return this.admin.getModerationQueue();
  }

  @Post('reviews/:reviewId/moderate')
  moderateReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reviewId') reviewId: string,
    @Body() input: ModerateReviewDto,
  ) {
    return this.admin.moderateReview(user, reviewId, input);
  }

  @Post('discussions/:postId/moderate')
  moderateDiscussion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('postId') postId: string,
    @Body() input: ModerateDiscussionDto,
  ) {
    return this.admin.moderateDiscussion(user, postId, input);
  }

  @Post('reports/:reportId/resolve')
  resolveReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reportId') reportId: string,
    @Body() input: ResolveReportDto,
  ) {
    return this.admin.resolveReport(user, reportId, input);
  }

  @Get('audit-logs')
  getAuditLogs(@Query('limit') limit?: string) {
    return this.admin.getAuditLogs(limit ? Number(limit) : undefined);
  }

  @Get('settings')
  getPlatformSettings() {
    return this.admin.getPlatformSettings();
  }

  @Post('settings')
  savePlatformSetting(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: SavePlatformSettingDto,
  ) {
    return this.admin.savePlatformSetting(user, input);
  }

  @Get('analytics')
  getAnalytics() {
    return this.admin.getAnalytics();
  }
}
