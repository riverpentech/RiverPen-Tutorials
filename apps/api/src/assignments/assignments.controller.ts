import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
  GradeSubmissionDto,
  PublishAssignmentDto,
  SaveAssignmentDto,
  SubmitAssignmentWorkDto,
} from './assignments.dto.js';
import { AssignmentsService } from './assignments.service.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get('assignments/my')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getMyAssignments(@CurrentUser() user: AuthenticatedUser) {
    return this.assignments.getMyAssignments(user);
  }

  @Get('assignments/submissions/my')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getMySubmissions(@CurrentUser() user: AuthenticatedUser) {
    return this.assignments.getMySubmissions(user);
  }

  @Get('assignments/courses/:courseId')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  getCourseAssignments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.assignments.getCourseAssignments(user, courseId);
  }

  @Post('assignments/:assignmentId/submit')
  @Roles('STUDENT', 'INSTRUCTOR', 'ADMIN')
  submitAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
    @Body() input: SubmitAssignmentWorkDto,
  ) {
    return this.assignments.submitAssignment(user, assignmentId, input);
  }

  @Get('instructor/courses/:courseId/assignments')
  @Roles('INSTRUCTOR', 'ADMIN')
  listAssignmentsForCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.assignments.listAssignmentsForCourse(user, courseId);
  }

  @Post('instructor/courses/:courseId/assignments')
  @Roles('INSTRUCTOR', 'ADMIN')
  saveAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: SaveAssignmentDto,
  ) {
    return this.assignments.saveAssignment(user, courseId, input);
  }

  @Post('instructor/assignments/:assignmentId/publish')
  @Roles('INSTRUCTOR', 'ADMIN')
  publishAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
    @Body() input: PublishAssignmentDto,
  ) {
    return this.assignments.publishAssignment(
      user,
      assignmentId,
      input.publish,
    );
  }

  @Delete('instructor/assignments/:assignmentId')
  @Roles('INSTRUCTOR', 'ADMIN')
  deleteAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
  ) {
    return this.assignments.deleteAssignment(user, assignmentId);
  }

  @Get('instructor/grading/submissions')
  @Roles('INSTRUCTOR', 'ADMIN')
  listSubmissionsForGrading(
    @CurrentUser() user: AuthenticatedUser,
    @Query('courseId') courseId?: string,
    @Query('status') status?: string,
  ) {
    return this.assignments.listSubmissionsForGrading(user, courseId, status);
  }

  @Post('instructor/submissions/:submissionId/grade')
  @Roles('INSTRUCTOR', 'ADMIN')
  gradeSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId') submissionId: string,
    @Body() input: GradeSubmissionDto,
  ) {
    return this.assignments.gradeSubmission(user, submissionId, input);
  }
}
