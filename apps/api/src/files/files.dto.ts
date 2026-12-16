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
import type { CloudinaryAssetKind } from '../common/cloudinary/cloudinary.service.js';

const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

export class CloudinarySignatureDto {
  @IsIn(['profile-image', 'course-cover', 'public'])
  kind!: CloudinaryAssetKind;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;
}

export class CloudinaryConfirmDto {
  @IsIn(['profile-image', 'course-cover', 'public'])
  kind!: CloudinaryAssetKind;

  @IsString()
  @MinLength(3)
  @MaxLength(255)
  publicId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @IsOptional()
  @IsIn(['user-avatar', 'course-cover'])
  target?: 'user-avatar' | 'course-cover';

  @IsOptional()
  @IsString()
  targetId?: string;
}

export class CloudinaryCleanupDto {
  /** Defaults to true — pass false to actually delete orphaned assets. */
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}

export type R2UploadPurpose = 'material' | 'submission';

export class R2InitUploadDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(120)
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(5 * 1024 * 1024 * 1024)
  sizeBytes!: number;

  @IsOptional()
  @IsIn(['material', 'submission'])
  purpose?: R2UploadPurpose;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsString()
  lessonId?: string;
}

export class R2CompleteUploadDto {
  @IsString()
  fileId!: string;
}

export class R2MultipartInitDto extends R2InitUploadDto {}

export class R2MultipartPartDto {
  @IsString()
  fileId!: string;

  @IsInt()
  @Min(1)
  @Max(10_000)
  partNumber!: number;
}

export class R2MultipartCompleteDto {
  @IsString()
  fileId!: string;

  @IsString()
  uploadId!: string;

  @IsOptional()
  parts?: { partNumber: number; etag: string }[];
}

export class R2MultipartAbortDto {
  @IsString()
  fileId!: string;

  @IsString()
  uploadId!: string;
}

export { IMAGE_MIME_TYPES };
