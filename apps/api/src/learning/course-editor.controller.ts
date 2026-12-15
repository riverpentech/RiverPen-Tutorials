import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  EditorCreateCourseDto,
  EditorUpdateCourseDto,
  ReorderItemsDto,
  SaveLessonDto,
  SaveSectionDto,
} from './dto/course-editor.dto.js';
import { CourseEditorService } from './course-editor.service.js';

@Controller('instructor')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('INSTRUCTOR', 'ADMIN')
export class CourseEditorController {
  constructor(private readonly editor: CourseEditorService) {}

  @Get('courses')
  getMyCourses(@CurrentUser() user: AuthenticatedUser) {
    return this.editor.getMyCourses(user);
  }

  @Get('dashboard')
  getInstructorDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.editor.getInstructorDashboard(user);
  }

  @Post('courses')
  createCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: EditorCreateCourseDto,
  ) {
    return this.editor.createCourse(user, input);
  }

  @Get('courses/:courseId/editor')
  getCourseForEditor(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.editor.getCourseForEditor(user, courseId);
  }

  @Patch('courses/:courseId')
  updateCourseDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: EditorUpdateCourseDto,
  ) {
    return this.editor.updateCourseDetails(user, courseId, input);
  }

  @Post('courses/:courseId/submit')
  submitForReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.editor.submitForReview(user, courseId);
  }

  @Post('courses/:courseId/publish')
  publishCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.editor.publishCourse(user, courseId);
  }

  @Post('courses/:courseId/archive')
  archiveCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.editor.archiveCourse(user, courseId);
  }

  @Delete('courses/:courseId')
  deleteCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
  ) {
    return this.editor.deleteCourse(user, courseId);
  }

  @Post('courses/:courseId/sections')
  saveSection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: SaveSectionDto,
  ) {
    return this.editor.saveSection(user, courseId, input);
  }

  @Delete('courses/:courseId/sections/:sectionId')
  deleteSection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('sectionId') sectionId: string,
  ) {
    return this.editor.deleteSection(user, courseId, sectionId);
  }

  @Patch('courses/:courseId/sections/order')
  reorderSections(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: ReorderItemsDto,
  ) {
    return this.editor.reorderSections(user, courseId, input.ids);
  }

  @Post('courses/:courseId/lessons')
  saveLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: SaveLessonDto,
  ) {
    return this.editor.saveLesson(user, courseId, input);
  }

  @Delete('courses/:courseId/lessons/:lessonId')
  deleteLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.editor.deleteLesson(user, courseId, lessonId);
  }

  @Patch('courses/:courseId/sections/:sectionId/lessons/order')
  reorderLessons(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Param('sectionId') sectionId: string,
    @Body() input: ReorderItemsDto,
  ) {
    return this.editor.reorderLessons(user, courseId, sectionId, input.ids);
  }
}
