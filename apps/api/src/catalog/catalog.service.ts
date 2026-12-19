import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/db.service.js';
import { pool } from '../prisma/db.js';
import {
  cacheGet,
  cacheSet,
  escapeLikePattern,
  type CacheEntry,
} from '../common/search-cache.js';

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

function safeJsonObjects(
  value: string | null | undefined,
): Array<{ question: string; answer: string }> {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { question: unknown; answer: unknown } =>
          Boolean(item) && typeof item === 'object',
      )
      .map((item) => ({
        question: typeof item.question === 'string' ? item.question : '',
        answer: typeof item.answer === 'string' ? item.answer : '',
      }))
      .filter((item) => item.question.trim() && item.answer.trim());
  } catch {
    return [];
  }
}

const LIST_CACHE_TTL_MS = 45_000;
const LIST_CACHE_MAX = 200;
const SUGGESTION_CACHE_TTL_MS = 60_000;
const SUGGESTION_CACHE_MAX = 200;

const LIST_COURSE_COLUMNS = [
  'id',
  'slug',
  'title',
  'shortDescription',
  'thumbnailUrl',
  'difficulty',
  'language',
  'price',
  'currency',
  'rating',
  'reviewCount',
  'enrolmentCount',
  'estimatedDuration',
  'lessonCount',
  'targetAudience',
  'moderationNote',
  'status',
  'publishedAt',
  'createdAt',
  'updatedAt',
  'categoryId',
  'instructorId',
] as const;

@Injectable()
export class CatalogService {
  private readonly listCache = new Map<string, CacheEntry<unknown>>();
  private readonly suggestionCache = new Map<
    string,
    CacheEntry<{ items: unknown[] }>
  >();

  constructor(private readonly database: DatabaseService) {}

  async listCourses(query: ListCatalogCoursesQuery = {}) {
    const cacheKey = JSON.stringify({
      q: query.q?.trim().toLowerCase() ?? '',
      category: query.category ?? '',
      difficulty: query.difficulty ?? '',
      price: query.price ?? 'all',
      language: query.language ?? '',
      minRating: query.minRating ?? 0,
      sort: query.sort ?? 'recent',
      limit: query.limit ?? 24,
    });
    const cached = cacheGet(this.listCache, cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.loadCourses(query);
    cacheSet(this.listCache, cacheKey, result, LIST_CACHE_TTL_MS, LIST_CACHE_MAX);
    return result;
  }

  private async loadCourses(query: ListCatalogCoursesQuery) {
    const courses = await this.database.orm.public.Course.select(
      ...LIST_COURSE_COLUMNS,
    )
      .where({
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
          objectives: [],
          prerequisites: [],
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

  /** Resolves a course by slug, falling back to id for legacy links. */
  private async findPublishedCourse(identifier: string) {
    const bySlug = await this.database.orm.public.Course.where({
      slug: identifier,
      status: 'PUBLISHED',
    }).first();
    if (bySlug) return bySlug;
    return this.database.orm.public.Course.where({
      id: identifier,
      status: 'PUBLISHED',
    }).first();
  }

  async getCourseBySlug(slug: string) {
    const course = await this.findPublishedCourse(slug);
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
        .limit(30)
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
      faqs: safeJsonObjects(course.faqs),
      instructor,
      category,
      sections: sections.map((section) => ({
        ...section,
        lessons: lessons.filter((lesson) => lesson.sectionId === section.id),
      })),
      reviews: reviewsWithLearners,
    };
  }

  async getFreePreviewLesson(slug: string, lessonId: string) {
    const course = await this.findPublishedCourse(slug);
    if (!course) return null;

    const lesson = await this.database.orm.public.Lesson.select(
      'id',
      'courseId',
      'sectionId',
      'title',
      'type',
      'content',
      'mediaUrl',
      'externalUrl',
      'durationMinutes',
      'isFreePreview',
    )
      .where({ id: lessonId, courseId: course.id, isFreePreview: true })
      .first();
    if (!lesson) return null;

    const section = await this.database.orm.public.CourseSection.select('title')
      .where({ id: lesson.sectionId, courseId: course.id })
      .first();
    return { ...lesson, sectionTitle: section?.title ?? 'Course preview' };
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
      .where({ id: instructorId, role: 'INSTRUCTOR', accountStatus: 'ACTIVE' })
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

  async courseSuggestions(rawQuery: string | undefined) {
    const q = rawQuery?.trim().slice(0, 80) ?? '';
    if (q.length < 2) {
      return { items: [] };
    }

    const cacheKey = q.toLowerCase();
    const cached = cacheGet(this.suggestionCache, cacheKey);
    if (cached) {
      return cached;
    }

    const pattern = `%${escapeLikePattern(q)}%`;
    const { rows } = await pool.query(
      `SELECT
         c."id",
         c."slug",
         c."title",
         c."difficulty",
         c."price",
         c."currency",
         cat."name" AS "categoryName",
         cat."slug" AS "categorySlug",
         u."fullName" AS "instructorName"
       FROM "Course" c
       LEFT JOIN "CourseCategory" cat ON cat."id" = c."categoryId"
       LEFT JOIN "User" u ON u."id" = c."instructorId"
       WHERE c."status" = 'PUBLISHED'
         AND (
           c."title" ILIKE $1
           OR c."shortDescription" ILIKE $1
           OR cat."name" ILIKE $1
           OR u."fullName" ILIKE $1
         )
       ORDER BY c."enrolmentCount" DESC, c."publishedAt" DESC NULLS LAST
       LIMIT 6`,
      [pattern],
    );

    const result = { items: rows };
    cacheSet(
      this.suggestionCache,
      cacheKey,
      result,
      SUGGESTION_CACHE_TTL_MS,
      SUGGESTION_CACHE_MAX,
    );
    return result;
  }
}
