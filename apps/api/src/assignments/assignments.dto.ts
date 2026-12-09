import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SubmitAssignmentWorkDto {
  @IsString()
  @MinLength(1)
  @MaxLength(600)
  fileUri!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fileName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  note?: string;
}

export class SaveAssignmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  assignmentId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  instructions?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000)
  maxMarks?: number;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];

  @IsOptional()
  @IsIn(['accept', 'reject', 'accept_with_note'])
  latePolicy?: 'accept' | 'reject' | 'accept_with_note';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attachments?: string[];
}

export class PublishAssignmentDto {
  @IsBoolean()
  publish!: boolean;
}

export class GradeSubmissionDto {
  @IsNumber()
  @Min(0)
  @Max(1_000)
  grade!: number;

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  feedback?: string;
}
