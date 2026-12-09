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
  SubmitInstructorApplicationDto,
  UpdateMyProfileDto,
} from './instructors.dto.js';
import { InstructorsService } from './instructors.service.js';

@Controller('instructors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InstructorsController {
  constructor(private readonly instructors: InstructorsService) {}

  @Get('applications/me')
  getMyApplication(@CurrentUser() user: AuthenticatedUser) {
    return this.instructors.getMyApplication(user);
  }

  @Post('applications/me')
  submitApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: SubmitInstructorApplicationDto,
  ) {
    return this.instructors.submitApplication(user, input);
  }

  @Patch('profile/me')
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: UpdateMyProfileDto,
  ) {
    return this.instructors.updateMyProfile(user, input);
  }

  @Get('courses/:courseId/learners')
  @Roles('INSTRUCTOR', 'ADMIN')
  getCourseLearners(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.instructors.getCourseLearners(user, courseId);
  }

  @Get('analytics')
  @Roles('INSTRUCTOR', 'ADMIN')
  getInstructorAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Query('courseId') courseId?: string,
  ) {
    return this.instructors.getInstructorAnalytics(user, courseId);
  }
}
