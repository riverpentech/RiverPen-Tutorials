import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SetUserRoleDto {
  @IsIn(['STUDENT', 'INSTRUCTOR', 'ADMIN'])
  role!: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
}

export class SetUserStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED', 'DEACTIVATED'])
  status!: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
}

export class ModerateCourseDto {
  @IsIn([
    'UNDER_REVIEW',
    'APPROVED',
    'REJECTED',
    'SUSPENDED',
    'PUBLISHED',
    'ARCHIVED',
  ])
  decision!:
    | 'UNDER_REVIEW'
    | 'APPROVED'
    | 'REJECTED'
    | 'SUSPENDED'
    | 'PUBLISHED'
    | 'ARCHIVED';

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  note?: string;
}

export class SaveCategoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  categoryId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(200)
  position?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ModerateReviewDto {
  @IsIn(['PUBLISHED', 'HIDDEN'])
  status!: 'PUBLISHED' | 'HIDDEN';
}

export class ModerateDiscussionDto {
  @IsIn(['VISIBLE', 'HIDDEN'])
  status!: 'VISIBLE' | 'HIDDEN';
}

export class ResolveReportDto {
  @IsIn(['RESOLVED', 'DISMISSED'])
  status!: 'RESOLVED' | 'DISMISSED';

  @IsOptional()
  @IsString()
  @MaxLength(600)
  note?: string;
}

export class SavePlatformSettingDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  settingId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  key!: string;

  @IsString()
  @MaxLength(2_000)
  value!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;
}

export class SetEnrolmentStatusDto {
  @IsIn(['ACTIVE', 'COMPLETED', 'CANCELLED', 'SUSPENDED', 'REFUNDED'])
  status!: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'SUSPENDED' | 'REFUNDED';

  @IsOptional()
  @IsString()
  @MaxLength(400)
  note?: string;
}

export class ReviewInstructorApplicationDto {
  @IsIn(['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'])
  decision!: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  note?: string;
}
