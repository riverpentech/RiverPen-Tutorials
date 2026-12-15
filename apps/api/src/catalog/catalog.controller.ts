import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { CatalogService } from './catalog.service.js';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('courses/suggestions')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  courseSuggestions(@Query('q') q?: string) {
    return this.catalog.courseSuggestions(q);
  }

  @Get('courses')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  listCourses(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('difficulty') difficulty?: string,
    @Query('price') price?: 'all' | 'free' | 'paid',
    @Query('language') language?: string,
    @Query('minRating') minRating?: string,
    @Query('sort') sort?: 'recent' | 'popular' | 'rating',
    @Query('limit') limit?: string,
  ) {
    return this.catalog.listCourses({
      q,
      category,
      difficulty,
      price,
      language,
      minRating: minRating ? Number(minRating) : undefined,
      sort,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('categories')
  listCategories() {
    return this.catalog.listCategories();
  }

  @Get('courses/:slug')
  async getCourseBySlug(@Param('slug') slug: string) {
    const course = await this.catalog.getCourseBySlug(slug);
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    return course;
  }

  @Get('courses/:slug/lessons/:lessonId/preview')
  async getFreePreviewLesson(
    @Param('slug') slug: string,
    @Param('lessonId') lessonId: string,
  ) {
    const lesson = await this.catalog.getFreePreviewLesson(slug, lessonId);
    if (!lesson) {
      throw new NotFoundException('Preview lesson not found.');
    }
    return lesson;
  }

  @Get('instructors')
  listInstructors() {
    return this.catalog.listInstructors();
  }

  @Get('instructors/:instructorId')
  async getInstructorProfile(@Param('instructorId') instructorId: string) {
    const profile = await this.catalog.getInstructorProfile(instructorId);
    if (!profile) {
      throw new NotFoundException('Instructor not found.');
    }
    return profile;
  }
}
