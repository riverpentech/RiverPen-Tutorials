import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateCourseReviewDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3_000)
  body?: string;
}

export class CreateDiscussionPostDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lessonId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  parentId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(4_000)
  body!: string;
}

export class ReportContentDto {
  @IsIn(['review', 'discussion', 'course', 'lesson'])
  contentType!: 'review' | 'discussion' | 'course' | 'lesson';

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  contentId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  courseId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  details?: string;
}

export class MarkNotificationsReadDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  notificationId?: string;

  @IsOptional()
  @IsBoolean()
  all?: boolean;
}

export class MarkUnreadSinceDto {
  @IsDateString()
  since!: string;
}
