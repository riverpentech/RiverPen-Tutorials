import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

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
