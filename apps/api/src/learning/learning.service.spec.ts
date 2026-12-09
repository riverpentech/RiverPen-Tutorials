import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import { LearningService } from './learning.service.js';

describe('LearningService assignment submissions', () => {
  let module: TestingModule;
  let service: LearningService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [LearningService, { provide: DatabaseService, useValue: {} }],
    }).compile();
    service = module.get(LearningService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('requires assignment work or an attachment before accessing the database', async () => {
    const student: AuthenticatedUser = {
      id: 'student-id',
      email: 'student@example.test',
      fullName: 'Test Student',
      role: 'STUDENT',
      emailVerified: true,
    };

    await expect(
      service.submitAssignment(student, 'assignment-id', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires student role to create a course review', async () => {
    const instructor: AuthenticatedUser = {
      id: 'instructor-id',
      email: 'instructor@example.test',
      fullName: 'Test Instructor',
      role: 'INSTRUCTOR',
      emailVerified: true,
    };

    await expect(
      service.createCourseReview(instructor, 'course-id', { rating: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
