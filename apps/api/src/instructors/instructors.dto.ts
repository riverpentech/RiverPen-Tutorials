import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SubmitInstructorApplicationDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(7)
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  expertise!: string;

  @IsString()
  @MinLength(40)
  @MaxLength(4_000)
  bio!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  qualifications?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  certifications?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  photoUrl?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  documentUris?: string[];
}

export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  avatarUrl?: string;
}
