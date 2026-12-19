import {
  Body,
  Controller,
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
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  CreateCourseReviewDto,
  GradeAssignmentSubmissionDto,
  RecordAssessmentResultDto,
  SubmitAssignmentDto,
  UpdateLessonProgressDto,
} from './dto/course.dto.js';
import {
  SaveLessonPositionDto,
  SetLessonCompletionDto,
} from './dto/course-editor.dto.js';
import { LearningService } from './learning.service.js';

@Controller('learning')
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.learning.dashboard(user);
  }

  @Get('courses/:courseId/access')
  @UseGuards(JwtAuthGuard)
  getCourseAccess(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.learning.getCourseAccess(user, courseId);
  }

  @Get('courses/:courseId/session')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getLearningSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.learning.getLearningSession(user, courseId, lessonId);
  }

  @Post('courses/:courseId/lessons/:lessonId/complete')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  setLessonCompletion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Body() input: SetLessonCompletionDto,
  ) {
    return this.learning.setLessonCompletion(
      user,
      courseId,
      lessonId,
      input.completed,
    );
  }

  @Post('courses/:courseId/lessons/:lessonId/position')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  saveLessonPosition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
    @Body() input: SaveLessonPositionDto,
  ) {
    return this.learning.saveLessonPosition(
      user,
      courseId,
      lessonId,
      input.position,
      input.seconds,
    );
  }

  @Get('enrolments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  myEnrolments(@CurrentUser() user: AuthenticatedUser) {
    return this.learning.myEnrolments(user);
  }

  @Get('courses/:courseId/reviews')
  listCourseReviews(
    @Param('courseId') courseId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.learning.listCourseReviews(
      courseId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Post('courses/:courseId/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  createCourseReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: CreateCourseReviewDto,
  ) {
    return this.learning.createCourseReview(user, courseId, input);
  }

  @Post('courses/:courseId/enrol')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  enrol(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.learning.enrol(user, courseId);
  }

  @Get('courses/:courseId/lessons/:lessonId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.learning.getLesson(user, courseId, lessonId);
  }

  @Post('lessons/:lessonId/progress')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  updateProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('lessonId') lessonId: string,
    @Body() input: UpdateLessonProgressDto,
  ) {
    return this.learning.updateProgress(user, lessonId, input);
  }

  @Get('courses/:courseId/assignments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  assignments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.learning.assignments(user, courseId);
  }

  @Post('assignments/:assignmentId/submissions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  submitAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
    @Body() input: SubmitAssignmentDto,
  ) {
    return this.learning.submitAssignment(user, assignmentId, input);
  }

  @Get('assignments/:assignmentId/submissions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  assignmentSubmissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
  ) {
    return this.learning.assignmentSubmissions(user, assignmentId);
  }

  @Patch('assignment-submissions/:submissionId/grade')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  gradeAssignmentSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId') submissionId: string,
    @Body() input: GradeAssignmentSubmissionDto,
  ) {
    return this.learning.gradeAssignmentSubmission(user, submissionId, input);
  }

  @Get('courses/:courseId/assessments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  assessments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.learning.assessments(user, courseId);
  }

  @Get('assessments/:assessmentId/results')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  assessmentResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.learning.assessmentResults(user, assessmentId);
  }

  @Post('assessments/:assessmentId/results')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  recordAssessmentResult(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
    @Body() input: RecordAssessmentResultDto,
  ) {
    return this.learning.recordAssessmentResult(user, assessmentId, input);
  }

  @Get('notifications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  notifications(@CurrentUser() user: AuthenticatedUser) {
    return this.learning.notifications(user);
  }

  @Patch('notifications/:notificationId/read')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  markNotificationRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('notificationId') notificationId: string,
  ) {
    return this.learning.markNotificationRead(user, notificationId);
  }
}
