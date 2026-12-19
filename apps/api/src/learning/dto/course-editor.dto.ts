import { Type } from 'class-transformer';
import {
  IsArray,
  ArrayNotEmpty,
  ArrayUnique,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CourseFaqDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  question!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(5_000)
  answer!: string;
}

export class EditorCreateCourseDto {
  @IsString()
  @MinLength(6)
  @MaxLength(140)
  title!: string;

  @IsIn(['beginner', 'intermediate', 'advanced'])
  difficulty!: 'beginner' | 'intermediate' | 'advanced';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  shortDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  language?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  objectives?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  prerequisites?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetAudience?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseFaqDto)
  faqs?: CourseFaqDto[];

  @IsOptional()
  @IsBoolean()
  grantsCertificate?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedDuration?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  thumbnailUrl?: string;
}

export class EditorUpdateCourseDto {
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsIn(['beginner', 'intermediate', 'advanced'])
  difficulty?: 'beginner' | 'intermediate' | 'advanced';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  shortDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  language?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  objectives?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  prerequisites?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetAudience?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseFaqDto)
  faqs?: CourseFaqDto[];

  @IsOptional()
  @IsBoolean()
  grantsCertificate?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedDuration?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  thumbnailUrl?: string;
}

export class SaveSectionDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sectionId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(200)
  position?: number;
}

export class SaveLessonDto {
  @IsString()
  @MaxLength(80)
  sectionId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lessonId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsIn([
    'video',
    'text',
    'code',
    'pdf',
    'audio',
    'image',
    'link',
    'external',
    'presentation',
    'quiz',
    'assignment',
    'interactive',
  ])
  type!:
    | 'video'
    | 'text'
    | 'code'
    | 'pdf'
    | 'audio'
    | 'image'
    | 'link'
    | 'external'
    | 'presentation'
    | 'quiz'
    | 'assignment'
    | 'interactive';

  @IsOptional()
  @IsString()
  @MaxLength(400_000)
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  externalUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000)
  durationMinutes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  refId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  position?: number;

  @IsOptional()
  @IsBoolean()
  isFreePreview?: boolean;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;
}

export class SetLessonCompletionDto {
  @IsBoolean()
  completed!: boolean;
}

export class SaveLessonPositionDto {
  @IsNumber()
  @Min(0)
  @Max(360_000)
  position!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(360_000)
  seconds?: number;
}

export class ReorderItemsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  ids!: string[];
}
