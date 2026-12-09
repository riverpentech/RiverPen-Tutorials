import {
  IsArray,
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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AttemptAnswerItemDto {
  @IsString()
  @MaxLength(80)
  questionId!: string;

  @IsOptional()
  answer?: string | string[] | boolean | null;
}

export class SubmitAttemptDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttemptAnswerItemDto)
  answers!: AttemptAnswerItemDto[];
}

export class SaveAssessmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  assessmentId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsIn(['quiz', 'exam'])
  type!: 'quiz' | 'exam';

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  instructions?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  timeLimitMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxAttempts?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  passMark?: number;

  @IsOptional()
  @IsBoolean()
  randomizeQuestions?: boolean;

  @IsOptional()
  @IsBoolean()
  randomizeOptions?: boolean;

  @IsOptional()
  @IsBoolean()
  showResultsImmediately?: boolean;

  @IsOptional()
  @IsDateString()
  availableFrom?: string;

  @IsOptional()
  @IsDateString()
  availableUntil?: string;
}

export class PublishAssessmentDto {
  @IsBoolean()
  publish!: boolean;
}

export class SaveQuestionDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  questionId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(4_000)
  questionText!: string;

  @IsIn([
    'single_choice',
    'multiple_select',
    'true_false',
    'short_answer',
    'fill_blank',
  ])
  type!:
    | 'single_choice'
    | 'multiple_select'
    | 'true_false'
    | 'short_answer'
    | 'fill_blank';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @IsArray()
  @IsString({ each: true })
  correctAnswers!: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  marks?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  position?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  explanation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  imageUrl?: string;
}
