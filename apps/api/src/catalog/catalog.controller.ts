import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';

import { CatalogService } from './catalog.service.js';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('courses')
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
