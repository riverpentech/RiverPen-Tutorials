import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/db.service.js';

export type ListCatalogCoursesQuery = {
  q?: string;
  category?: string;
  difficulty?: string;
  price?: 'all' | 'free' | 'paid';
  language?: string;
  minRating?: number;
  sort?: 'recent' | 'popular' | 'rating';
  limit?: number;
};

function safeJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

@Injectable()
export class CatalogService {
  constructor(private readonly database: DatabaseService) {}

  async listCourses(query: ListCatalogCoursesQuery = {}) {
    const courses = await this.database.orm.public.Course.where({
      status: 'PUBLISHED',
    })
      .orderBy((course) => course.publishedAt.desc())
      .limit(200)
      .all();

    const [categories, instructors] = await Promise.all([
      this.database.orm.public.CourseCategory.all(),
      this.database.orm.public.User.select('id', 'fullName', 'avatarUrl')
        .where({ role: 'INSTRUCTOR' })
        .all(),
    ]);

    const categoryById = new Map(categories.map((cat) => [cat.id, cat]));
    const instructorById = new Map(
      instructors.map((instructor) => [instructor.id, instructor]),
    );

    const search = query.q?.trim().toLowerCase() ?? '';
    const minRating = Number(query.minRating ?? 0);

    let items = courses
      .map((course) => {
        const category = course.categoryId
          ? categoryById.get(course.categoryId) ?? null
          : null;
        const instructor = instructorById.get(course.instructorId) ?? null;
        return {
          ...course,
          objectives: safeJsonArray(course.objectives),
          prerequisites: safeJsonArray(course.prerequisites),
          categoryName: category?.name ?? null,
          categorySlug: category?.slug ?? null,
          instructorName: instructor?.fullName ?? 'RiverPen Instructor',
          instructorAvatarUrl: instructor?.avatarUrl ?? null,
        };
      })
      .filter((course) => {
        if (
          query.category &&
          query.category !== 'all' &&
          course.categoryId !== query.category &&
          course.categorySlug !== query.category
        ) {
          return false;
        }
        if (
          query.difficulty &&
          query.difficulty !== 'all' &&
          course.difficulty !== query.difficulty
        ) {
          return false;
        }
        if (query.price === 'free' && course.price > 0) {
          return false;
        }
        if (query.price === 'paid' && course.price <= 0) {
          return false;
        }
        if (
          query.language &&
          query.language !== 'all' &&
          course.language.toLowerCase() !== query.language.toLowerCase()
        ) {
          return false;
        }
        if (minRating > 0 && course.rating < minRating) {
          return false;
        }
        if (search) {
          const haystack = [
            course.title,
            course.shortDescription ?? '',
            course.instructorName,
            course.categoryName ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(search)) {
            return false;
          }
        }
        return true;
      });

    if (query.sort === 'popular') {
      items = items.sort((a, b) => b.enrolmentCount - a.enrolmentCount);
    } else if (query.sort === 'rating') {
      items = items.sort((a, b) => b.rating - a.rating);
    }

    const limit = Math.min(Math.max(Number(query.limit) || 24, 1), 48);
    return {
      items: items.slice(0, limit),
      total: items.length,
    };
  }

  async listCategories() {
    return this.database.orm.public.CourseCategory.where({ isActive: true })
      .orderBy((category) => category.position.asc())
      .limit(40)
      .all();
  }

  async getCourseBySlug(slug: string) {
    const course = await this.database.orm.public.Course.where({
      slug,
      status: 'PUBLISHED',
    }).first();
    if (!course) {
      return null;
    }

    const [instructor, category, sections, lessons, reviews] = await Promise.all([
      this.database.orm.public.User.select(
        'id',
        'fullName',
        'headline',
        'bio',
        'expertise',
        'avatarUrl',
      )
        .where({ id: course.instructorId })
        .first(),
      course.categoryId
        ? this.database.orm.public.CourseCategory.where({
            id: course.categoryId,
          }).first()
        : Promise.resolve(null),
      this.database.orm.public.CourseSection.where({ courseId: course.id })
        .orderBy((section) => section.position.asc())
        .all(),
      this.database.orm.public.Lesson.select(
        'id',
        'sectionId',
        'title',
        'type',
        'durationMinutes',
        'position',
        'isFreePreview',
        'isMandatory',
      )
        .where({ courseId: course.id })
        .orderBy((lesson) => lesson.position.asc())
        .all(),
      this.database.orm.public.CourseReview.where({
        courseId: course.id,
        status: 'PUBLISHED',
      })
        .orderBy((review) => review.createdAt.desc())
        .limit(10)
        .all(),
    ]);

    const reviewsWithLearners = await Promise.all(
      reviews.map(async (review) => {
        const learner = await this.database.orm.public.User.select(
          'id',
          'fullName',
        )
          .where({ id: review.learnerId })
          .first();
        return {
          ...review,
          learnerName: learner?.fullName ?? 'Learner',
        };
      }),
    );

    return {
      ...course,
      objectives: safeJsonArray(course.objectives),
      prerequisites: safeJsonArray(course.prerequisites),
      instructor,
      category,
      sections: sections.map((section) => ({
        ...section,
        lessons: lessons.filter((lesson) => lesson.sectionId === section.id),
      })),
      reviews: reviewsWithLearners,
    };
  }

  async listInstructors() {
    return this.database.orm.public.User.select(
      'id',
      'fullName',
      'headline',
      'bio',
      'expertise',
      'avatarUrl',
    )
      .where({ role: 'INSTRUCTOR', accountStatus: 'ACTIVE' })
      .orderBy((user) => user.createdAt.desc())
      .limit(60)
      .all();
  }

  async getInstructorProfile(instructorId: string) {
    const instructor = await this.database.orm.public.User.select(
      'id',
      'fullName',
      'headline',
      'bio',
      'expertise',
      'avatarUrl',
      'role',
    )
      .where({ id: instructorId })
      .first();
    if (!instructor) {
      return null;
    }

    const courses = await this.database.orm.public.Course.where({
      instructorId,
      status: 'PUBLISHED',
    })
      .orderBy((course) => course.publishedAt.desc())
      .limit(12)
      .all();

    return {
      instructor,
      courses: courses.map((course) => ({
        ...course,
        objectives: safeJsonArray(course.objectives),
        prerequisites: safeJsonArray(course.prerequisites),
      })),
    };
  }
}
