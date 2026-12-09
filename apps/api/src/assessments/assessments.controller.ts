import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  PublishAssessmentDto,
  SaveAssessmentDto,
  SaveQuestionDto,
  SubmitAttemptDto,
} from './assessments.dto.js';
import { AssessmentsService } from './assessments.service.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssessmentsController {
  constructor(private readonly assessments: AssessmentsService) {}

  @Get('assessments/my')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getMyAssessments(@CurrentUser() user: AuthenticatedUser) {
    return this.assessments.getMyAssessments(user);
  }

  @Get('assessments/courses/:courseId')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getCourseAssessments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.assessments.getCourseAssessments(user, courseId);
  }

  @Post('assessments/:assessmentId/attempts')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  startAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.assessments.startAttempt(user, assessmentId);
  }

  @Get('assessments/attempts/:attemptId')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getAttemptPaper(
    @CurrentUser() user: AuthenticatedUser,
    @Param('attemptId') attemptId: string,
  ) {
    return this.assessments.getAttemptPaper(user, attemptId);
  }

  @Post('assessments/attempts/:attemptId/submit')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  submitAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('attemptId') attemptId: string,
    @Body() input: SubmitAttemptDto,
  ) {
    return this.assessments.submitAttempt(user, attemptId, input);
  }

  @Get('instructor/courses/:courseId/assessments')
  @Roles('INSTRUCTOR', 'ADMIN')
  listAssessmentsForCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.assessments.listAssessmentsForCourse(user, courseId);
  }

  @Post('instructor/courses/:courseId/assessments')
  @Roles('INSTRUCTOR', 'ADMIN')
  saveAssessment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: SaveAssessmentDto,
  ) {
    return this.assessments.saveAssessment(user, courseId, input);
  }

  @Post('instructor/assessments/:assessmentId/publish')
  @Roles('INSTRUCTOR', 'ADMIN')
  publishAssessment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
    @Body() input: PublishAssessmentDto,
  ) {
    return this.assessments.publishAssessment(
      user,
      assessmentId,
      input.publish,
    );
  }

  @Delete('instructor/assessments/:assessmentId')
  @Roles('INSTRUCTOR', 'ADMIN')
  deleteAssessment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.assessments.deleteAssessment(user, assessmentId);
  }

  @Get('instructor/assessments/:assessmentId/questions')
  @Roles('INSTRUCTOR', 'ADMIN')
  listQuestions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.assessments.listQuestions(user, assessmentId);
  }

  @Post('instructor/assessments/:assessmentId/questions')
  @Roles('INSTRUCTOR', 'ADMIN')
  saveQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assessmentId') assessmentId: string,
    @Body() input: SaveQuestionDto,
  ) {
    return this.assessments.saveQuestion(user, assessmentId, input);
  }

  @Delete('instructor/questions/:questionId')
  @Roles('INSTRUCTOR', 'ADMIN')
  deleteQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questionId') questionId: string,
  ) {
    return this.assessments.deleteQuestion(user, questionId);
  }

  @Get('instructor/courses/:courseId/attempts')
  @Roles('INSTRUCTOR', 'ADMIN')
  listCourseAttempts(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.assessments.listCourseAttempts(user, courseId);
  }
}
