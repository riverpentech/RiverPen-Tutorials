import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const learningContentStatuses = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

export class CreateCourseDto {
  @IsString()
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(140)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @IsString()
  @MaxLength(10_000)
  description!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;
}

export class UpdateCourseDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'SUSPENDED', 'ARCHIVED'])
  status?: 'DRAFT' | 'PUBLISHED' | 'SUSPENDED' | 'ARCHIVED';
}

export class CreateSectionDto {
  @IsString()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}

export class CreateAssignmentDto {
  @IsString()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsIn(learningContentStatuses)
  status?: (typeof learningContentStatuses)[number];
}

export class CreateAssessmentDto {
  @IsString()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsIn(learningContentStatuses)
  status?: (typeof learningContentStatuses)[number];
}

export class SubmitAssignmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  content?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2_000)
  attachmentUrl?: string;
}

export class GradeAssignmentSubmissionDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  grade!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  feedback?: string;
}

export class RecordAssessmentResultDto {
  @IsString()
  @IsNotEmpty()
  learnerId!: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  percentage!: number;

  @IsBoolean()
  passed!: boolean;
}

export class CreateLessonDto {
  @IsString()
  @MaxLength(160)
  title!: string;

  @IsString()
  @Matches(/^(video|text|link)$/)
  type!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  externalUrl?: string;

  @IsInt()
  @Min(0)
  durationMinutes!: number;

  @IsInt()
  @Min(0)
  position!: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;
}

export class UpdateLessonProgressDto {
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  lastPosition?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  secondsWatched?: number;
}

export class CreateCourseReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3_000)
  body?: string;
}
