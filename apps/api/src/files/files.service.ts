import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import {
  CLOUDINARY_ROOT_FOLDER,
  CloudinaryService,
  type CloudinaryAssetKind,
} from '../common/cloudinary/cloudinary.service.js';
import { R2StorageService } from './r2-storage.service.js';
import {
  assertDeclaredContentType,
  assertSizeWithinLimit,
  extensionForFileName,
  mimeTypeForExtension,
  MULTIPART_THRESHOLD_BYTES,
  sanitizeFileName,
  verifyMagicBytes,
} from './file-validation.js';
import type {
  CloudinaryConfirmDto,
  R2InitUploadDto,
  R2UploadPurpose,
} from './files.dto.js';

const PROVIDER_CLOUDINARY = 'CLOUDINARY';
const PROVIDER_R2 = 'R2';

const STATUS_PENDING = 'PENDING';
const STATUS_COMPLETE = 'COMPLETE';
const STATUS_DELETED = 'DELETED';

const VISIBILITY_PUBLIC = 'PUBLIC';
const VISIBILITY_PRIVATE = 'PRIVATE';

export interface ResolvedFile {
  redirectUrl?: string;
  stream?: Readable;
  mimeType: string;
  fileName: string;
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);
  private readonly uploadRoot = path.resolve(process.cwd(), 'uploads');

  constructor(
    private readonly database: DatabaseService,
    private readonly cloudinary: CloudinaryService,
    private readonly r2: R2StorageService,
  ) {}

  // ------------------------------------------------------------------
  // Cloudinary — public assets (signed direct uploads)
  // ------------------------------------------------------------------

  createCloudinarySignature(kind: CloudinaryAssetKind) {
    return this.cloudinary.createSignature(kind);
  }

  async confirmCloudinaryUpload(
    user: AuthenticatedUser,
    input: CloudinaryConfirmDto,
  ) {
    const publicId = input.publicId.trim();
    if (!publicId.startsWith(`${this.cloudinary.folderFor(input.kind)}/`)) {
      throw new BadRequestException('The uploaded image could not be verified.');
    }

    const existing = await this.database.orm.public.UploadedFile.where({
      publicId,
    }).first();
    if (existing && existing.status !== STATUS_DELETED) {
      return this.cloudinaryFileResponse(existing);
    }

    let verified;
    try {
      verified = await this.cloudinary.verifyAsset(input.kind, publicId);
    } catch (error) {
      this.logger.warn(
        `Cloudinary verification failed for ${publicId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadRequestException(
        'The uploaded image could not be verified. Please try again.',
      );
    }

    const fileName =
      input.fileName?.trim() ||
      path.basename(publicId).replace(/\.[^.]+$/, '') ||
      'image';

    const record = await this.database.orm.public.UploadedFile.create({
      ownerId: user.id,
      visibility: VISIBILITY_PUBLIC,
      provider: PROVIDER_CLOUDINARY,
      kind: input.kind,
      status: STATUS_COMPLETE,
      publicId,
      secureUrl: verified.secureUrl,
      originalName: sanitizeFileName(fileName),
      mimeType: `image/${verified.format === 'jpg' ? 'jpeg' : verified.format}`,
      sizeBytes: verified.bytes,
      storageKey: `cloudinary/${publicId}`,
    });

    await this.applyCloudinaryTarget(user, input, record.id, verified.secureUrl);

    return this.cloudinaryFileResponse(record);
  }

  private async applyCloudinaryTarget(
    user: AuthenticatedUser,
    input: CloudinaryConfirmDto,
    fileId: string,
    secureUrl: string,
  ) {
    if (input.target === 'user-avatar') {
      const targetId = input.targetId ?? user.id;
      if (targetId !== user.id && user.role !== 'ADMIN') {
        throw new ForbiddenException('You cannot update another user avatar.');
      }
      await this.database.orm.public.User.where({ id: targetId }).update({
        avatarUrl: secureUrl,
      });
      await this.retirePreviousCloudinaryAssets(user.id, 'profile-image', fileId);
      return;
    }

    if (input.target === 'course-cover') {
      if (!input.targetId) {
        throw new BadRequestException('A course is required to set a cover image.');
      }
      const course = await this.database.orm.public.Course.where({
        id: input.targetId,
      }).first();
      if (!course) {
        throw new NotFoundException('Course not found.');
      }
      if (user.role !== 'ADMIN' && course.instructorId !== user.id) {
        throw new ForbiddenException('You do not own this course.');
      }
      await this.database.orm.public.Course.where({ id: course.id }).update({
        thumbnailUrl: secureUrl,
      });
      await this.retirePreviousCloudinaryAssets(
        course.instructorId,
        'course-cover',
        fileId,
        course.id,
      );
      return;
    }
  }

  private async retirePreviousCloudinaryAssets(
    ownerId: string,
    kind: string,
    keepFileId: string,
    courseId?: string,
  ) {
    const previous = await this.database.orm.public.UploadedFile.where({
      ownerId,
      kind,
      provider: PROVIDER_CLOUDINARY,
      status: STATUS_COMPLETE,
      ...(courseId ? { courseId } : {}),
    }).all();

    for (const file of previous) {
      if (file.id === keepFileId || !file.publicId) continue;
      try {
        await this.cloudinary.destroyAsset(file.publicId);
      } catch (error) {
        this.logger.warn(
          `Failed to delete replaced Cloudinary asset ${file.publicId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      await this.database.orm.public.UploadedFile.where({ id: file.id }).update({
        status: STATUS_DELETED,
      });
    }
  }

  private cloudinaryFileResponse(record: {
    id: string;
    secureUrl: string | null;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    visibility: string;
    provider: string;
    status: string;
  }) {
    return {
      id: record.id,
      url: record.secureUrl,
      fileName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      visibility: record.visibility,
      provider: record.provider,
      status: record.status,
    };
  }

  // ------------------------------------------------------------------
  // Cloudflare R2 — private course materials (direct uploads)
  // ------------------------------------------------------------------

  async initR2Upload(
    user: AuthenticatedUser,
    input: R2InitUploadDto,
    forceMultipart = false,
  ) {
    const ext = extensionForFileName(input.fileName);
    assertDeclaredContentType(ext, input.contentType);
    assertSizeWithinLimit(ext, input.sizeBytes);

    const purpose: R2UploadPurpose = input.purpose ?? 'material';
    const { courseId, lessonId } = await this.resolveUploadContext(
      user,
      purpose,
      input.courseId,
      input.lessonId,
    );

    const key = this.buildObjectKey(user, purpose, courseId, lessonId, ext, input.fileName);
    const useMultipart =
      forceMultipart || input.sizeBytes > MULTIPART_THRESHOLD_BYTES;

    const record = await this.database.orm.public.UploadedFile.create({
      ownerId: user.id,
      visibility: VISIBILITY_PRIVATE,
      provider: PROVIDER_R2,
      kind: purpose,
      status: STATUS_PENDING,
      originalName: sanitizeFileName(input.fileName),
      mimeType: mimeTypeForExtension(ext),
      sizeBytes: input.sizeBytes,
      storageKey: key,
      courseId: courseId ?? null,
      lessonId: lessonId ?? null,
    });

    if (useMultipart) {
      const uploadId = await this.r2.createMultipartUpload(
        key,
        mimeTypeForExtension(ext),
      );
      await this.database.orm.public.UploadedFile.where({ id: record.id }).update({
        uploadId,
      });
      return {
        fileId: record.id,
        mode: 'multipart' as const,
        uploadId,
        partSizeBytes: 16 * 1024 * 1024,
        contentType: mimeTypeForExtension(ext),
        expiresInSeconds: 15 * 60,
      };
    }

    const uploadUrl = await this.r2.createUploadUrl(key, mimeTypeForExtension(ext));
    return {
      fileId: record.id,
      mode: 'single' as const,
      uploadUrl,
      contentType: mimeTypeForExtension(ext),
      expiresInSeconds: 15 * 60,
    };
  }

  private async resolveUploadContext(
    user: AuthenticatedUser,
    purpose: R2UploadPurpose,
    courseId?: string,
    lessonId?: string,
  ): Promise<{ courseId?: string; lessonId?: string }> {
    if (purpose === 'submission') {
      if (courseId) {
        const course = await this.database.orm.public.Course.where({
          id: courseId,
        }).first();
        if (!course) {
          throw new NotFoundException('Course not found.');
        }
      }
      return { courseId, lessonId };
    }

    if (!courseId) {
      throw new BadRequestException('A course is required to upload course materials.');
    }

    const course = await this.database.orm.public.Course.where({
      id: courseId,
    }).first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (user.role !== 'ADMIN' && course.instructorId !== user.id) {
      throw new ForbiddenException('Only the course instructor can upload materials.');
    }

    if (lessonId) {
      const lesson = await this.database.orm.public.Lesson.where({
        id: lessonId,
        courseId,
      }).first();
      if (!lesson) {
        throw new NotFoundException('Lesson not found in this course.');
      }
    }

    return { courseId, lessonId };
  }

  private buildObjectKey(
    user: AuthenticatedUser,
    purpose: R2UploadPurpose,
    courseId: string | undefined,
    lessonId: string | undefined,
    ext: string,
    fileName: string,
  ): string {
    const safeName = sanitizeFileName(fileName);
    const unique = `${randomUUID()}-${safeName}`;

    if (purpose === 'submission') {
      return `private/submissions/${user.id}/${unique}`;
    }

    const scope = lessonId ?? 'materials';
    return `private/courses/${courseId}/${scope}/${unique}`;
  }

  async createPartUploadUrl(
    user: AuthenticatedUser,
    fileId: string,
    partNumber: number,
  ) {
    const record = await this.getOwnedPendingUpload(user, fileId);
    if (!record.uploadId) {
      throw new BadRequestException('This upload must be started again.');
    }
    const url = await this.r2.createPartUploadUrl(
      record.storageKey,
      record.uploadId,
      partNumber,
    );
    return { url, expiresInSeconds: 15 * 60 };
  }

  async completeMultipartUpload(
    user: AuthenticatedUser,
    fileId: string,
    uploadId: string,
    parts: { partNumber: number; etag: string }[],
  ) {
    const record = await this.getOwnedPendingUpload(user, fileId);
    if (record.uploadId !== uploadId) {
      throw new BadRequestException('The upload session is no longer valid. Please try again.');
    }
    if (!Array.isArray(parts) || parts.length === 0) {
      throw new BadRequestException('The upload did not finish. Please try again.');
    }

    await this.r2.completeMultipartUpload(
      record.storageKey,
      uploadId,
      parts.map((part) => ({
        ETag: part.etag,
        PartNumber: part.partNumber,
      })),
    );

    return this.finalizeR2Upload(record);
  }

  async abortMultipartUpload(
    user: AuthenticatedUser,
    fileId: string,
    uploadId: string,
  ) {
    const record = await this.getOwnedPendingUpload(user, fileId);
    if (record.uploadId === uploadId) {
      await this.r2.abortMultipartUpload(record.storageKey, uploadId).catch(
        () => undefined,
      );
    }
    await this.database.orm.public.UploadedFile.where({ id: record.id }).update({
      status: STATUS_DELETED,
    });
    return { success: true };
  }

  async completeR2Upload(user: AuthenticatedUser, fileId: string) {
    const record = await this.getOwnedPendingUpload(user, fileId);
    if (record.uploadId) {
      throw new BadRequestException(
        'This is a multipart upload; complete it via the multipart endpoint.',
      );
    }
    return this.finalizeR2Upload(record);
  }

  private async finalizeR2Upload(record: {
    id: string;
    storageKey: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }) {
    const head = await this.r2.headObject(record.storageKey);
    if (!head) {
      throw new BadRequestException(
        'The file upload has not finished yet.',
      );
    }

    const actualSize = head.ContentLength ?? 0;
    const actualType = (head.ContentType ?? '').split(';')[0].trim().toLowerCase();
    const declaredType = record.mimeType.split(';')[0].trim().toLowerCase();

    if (actualSize !== record.sizeBytes || actualType !== declaredType) {
      await this.r2.deleteObject(record.storageKey).catch(() => undefined);
      await this.database.orm.public.UploadedFile.where({ id: record.id }).update({
        status: STATUS_DELETED,
      });
      throw new BadRequestException(
        'The uploaded file did not match what was declared. Please try again.',
      );
    }

    const ext = extensionForFileName(record.originalName);
    const headBytes = await this.r2.readFirstBytes(record.storageKey, 32);
    if (headBytes && !verifyMagicBytes(headBytes, ext)) {
      await this.r2.deleteObject(record.storageKey).catch(() => undefined);
      await this.database.orm.public.UploadedFile.where({ id: record.id }).update({
        status: STATUS_DELETED,
      });
      throw new BadRequestException(
        'The file contents do not match its type. Please upload a valid file.',
      );
    }

    await this.database.orm.public.UploadedFile.where({
      id: record.id,
    }).update({
      status: STATUS_COMPLETE,
      sizeBytes: actualSize,
      uploadId: null,
    });

    const fresh = await this.database.orm.public.UploadedFile.where({
      id: record.id,
    }).first();

    return {
      id: record.id,
      url: `/api/v1/files/private/${record.id}`,
      fileName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: fresh?.sizeBytes ?? actualSize,
      visibility: 'PRIVATE',
      provider: PROVIDER_R2,
      status: STATUS_COMPLETE,
    };
  }

  private async getOwnedPendingUpload(user: AuthenticatedUser, fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
    }).first();
    if (!record || record.provider !== PROVIDER_R2) {
      throw new NotFoundException('Upload not found.');
    }
    if (record.status === STATUS_DELETED) {
      throw new BadRequestException('This upload was aborted.');
    }
    if (record.ownerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('You do not own this upload.');
    }
    return record;
  }

  // ------------------------------------------------------------------
  // Reads
  // ------------------------------------------------------------------

  async resolvePublicFile(fileId: string) {
    const record = await this.getFileOrThrow(fileId, VISIBILITY_PUBLIC);
    return this.resolveRecord(record);
  }

  async resolvePreviewFile(fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
    }).first();
    if (!record || record.status === STATUS_DELETED) {
      throw new NotFoundException('File not found.');
    }
    if (record.visibility !== VISIBILITY_PUBLIC) {
      const privateUrl = `/api/v1/files/private/${record.id}`;
      const fileReferences = [record.id, privateUrl];
      const lessonGroups = await Promise.all(
        fileReferences.map((mediaUrl) =>
          this.database.orm.public.Lesson.select('courseId')
            .where({ mediaUrl, isFreePreview: true })
            .all(),
        ),
      );
      const courseIds = new Set(
        lessonGroups.flat().map((lesson) => lesson.courseId),
      );
      const publishedCourses = await Promise.all(
        [...courseIds].map((courseId) =>
          this.database.orm.public.Course.select('id')
            .where({ id: courseId, status: 'PUBLISHED' })
            .first(),
        ),
      );
      if (!publishedCourses.some(Boolean)) {
        throw new NotFoundException('File not found.');
      }
    }
    return this.resolveRecord(record);
  }

  async resolvePrivateFile(user: AuthenticatedUser, fileId: string) {
    const record = await this.getFileOrThrow(fileId);

    if (record.visibility !== VISIBILITY_PUBLIC && !(await this.canReadPrivateFile(user, record))) {
      throw new ForbiddenException('You do not have access to this file.');
    }

    return this.resolveRecord(record);
  }

  private async getFileOrThrow(fileId: string, visibility?: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
      ...(visibility ? { visibility } : {}),
    }).first();
    if (!record || record.status === STATUS_DELETED) {
      throw new NotFoundException('File not found.');
    }
    return record;
  }

  private async resolveRecord(record: {
    id: string;
    provider: string;
    status: string;
    storageKey: string;
    publicId: string | null;
    secureUrl: string | null;
    originalName: string;
    mimeType: string;
    visibility: string;
  }): Promise<ResolvedFile> {
    if (record.provider === PROVIDER_CLOUDINARY && record.secureUrl) {
      return {
        redirectUrl: record.secureUrl,
        mimeType: record.mimeType,
        fileName: record.originalName,
      };
    }

    if (record.provider === PROVIDER_R2) {
      const inline =
        record.mimeType.startsWith('image/') ||
        record.mimeType.startsWith('audio/') ||
        record.mimeType.startsWith('video/') ||
        record.mimeType === 'application/pdf';
      const redirectUrl = await this.r2.createDownloadUrl(record.storageKey, {
        fileName: record.originalName,
        mimeType: record.mimeType.split(';')[0],
        inline,
      });
      return {
        redirectUrl,
        mimeType: record.mimeType,
        fileName: record.originalName,
      };
    }

    return this.prepareLegacyStream(record);
  }

  private async prepareLegacyStream(record: {
    originalName: string;
    mimeType: string;
    storageKey: string;
  }): Promise<ResolvedFile> {
    const fullPath = path.resolve(this.uploadRoot, record.storageKey);
    if (!fullPath.startsWith(this.uploadRoot + path.sep)) {
      throw new NotFoundException('File not found.');
    }

    try {
      await stat(fullPath);
    } catch {
      throw new NotFoundException('File contents are unavailable.');
    }

    return {
      stream: createReadStream(fullPath),
      mimeType: record.mimeType,
      fileName: record.originalName,
    };
  }

  // ------------------------------------------------------------------
  // Deletes
  // ------------------------------------------------------------------

  async deleteFile(user: AuthenticatedUser, fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
    }).first();
    if (!record || record.status === STATUS_DELETED) {
      throw new NotFoundException('File not found.');
    }
    if (record.ownerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException('You do not own this file.');
    }

    if (record.provider === PROVIDER_R2) {
      await this.r2.deleteObject(record.storageKey).catch((error) => {
        this.logger.warn(
          `Failed to delete R2 object for file ${record.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    } else if (record.provider === PROVIDER_CLOUDINARY && record.publicId) {
      await this.cloudinary.destroyAsset(record.publicId).catch((error) => {
        this.logger.warn(
          `Failed to delete Cloudinary asset for file ${record.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    } else {
      const fullPath = path.resolve(this.uploadRoot, record.storageKey);
      if (fullPath.startsWith(this.uploadRoot + path.sep)) {
        await unlink(fullPath).catch(() => undefined);
      }
    }

    await this.database.orm.public.UploadedFile.where({ id: record.id }).update({
      status: STATUS_DELETED,
    });

    return { success: true };
  }

  /**
   * Removes Cloudinary assets under riverpen-tutorials/ that have no
   * matching non-deleted UploadedFile record (abandoned uploads, failed
   * confirms, replaced public assets). Strictly scoped to the project
   * folder — assets outside the prefix are never listed or touched.
   */
  async cleanupCloudinaryOrphans(dryRun = true) {
    const [remoteIds, records] = await Promise.all([
      this.cloudinary.listAssetIds(),
      this.database.orm.public.UploadedFile.select('publicId', 'status')
        .where({ provider: PROVIDER_CLOUDINARY })
        .all(),
    ]);

    const prefix = `${CLOUDINARY_ROOT_FOLDER}/`;
    const referenced = new Set(
      records
        .filter((record) => record.status !== STATUS_DELETED && record.publicId)
        .map((record) => record.publicId as string),
    );

    const scoped = remoteIds.filter((id) => id.startsWith(prefix));
    const orphans = scoped.filter((id) => !referenced.has(id));

    let deleted = 0;
    if (!dryRun) {
      for (const publicId of orphans) {
        try {
          await this.cloudinary.destroyAsset(publicId);
          deleted += 1;
        } catch (error) {
          this.logger.warn(
            `Failed to delete orphaned Cloudinary asset ${publicId}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    }

    return {
      dryRun,
      scanned: scoped.length,
      referenced: referenced.size,
      orphanCount: orphans.length,
      deleted,
      orphans: orphans.slice(0, 50),
    };
  }

  // ------------------------------------------------------------------
  // Authorization (unchanged semantics from the local-disk implementation)
  // ------------------------------------------------------------------

  private async canReadPrivateFile(
    user: AuthenticatedUser,
    record: { id: string; ownerId: string },
  ): Promise<boolean> {
    if (user.role === 'ADMIN' || record.ownerId === user.id) return true;

    const fileUrl = `/api/v1/files/private/${record.id}`;
    const fileReferences = [record.id, fileUrl];
    const [resourceGroups, mediaLessonGroups, submissionGroups] = await Promise.all([
      Promise.all(fileReferences.map((fileUri) =>
        this.database.orm.public.LearningResource.where({ fileUri }).all(),
      )),
      Promise.all(fileReferences.map((mediaUrl) =>
        this.database.orm.public.Lesson.select('id', 'courseId')
          .where({ mediaUrl })
          .all(),
      )),
      Promise.all(fileReferences.map((fileUri) =>
        this.database.orm.public.AssignmentSubmission.where({ fileUri }).all(),
      )),
    ]);
    const resources = resourceGroups.flat();
    const mediaLessons = mediaLessonGroups.flat();
    const submissions = submissionGroups.flat();

    if (submissions.some((submission) => submission.learnerId === user.id)) {
      return true;
    }

    const resourceLessons = await Promise.all(
      resources.map((resource) =>
        this.database.orm.public.Lesson.select('id', 'courseId')
          .where({ id: resource.lessonId })
          .first(),
      ),
    );
    const courseIds = new Set<string>([
      ...mediaLessons.map((lesson) => lesson.courseId),
      ...resourceLessons.flatMap((lesson) => (lesson ? [lesson.courseId] : [])),
    ]);

    const submissionAssignments = await Promise.all(
      submissions.map((submission) =>
        this.database.orm.public.Assignment.select('courseId')
          .where({ id: submission.assignmentId })
          .first(),
      ),
    );
    for (const assignment of submissionAssignments) {
      if (assignment) courseIds.add(assignment.courseId);
    }

    if (courseIds.size === 0) return false;

    const [courses, enrolments] = await Promise.all([
      this.database.orm.public.Course.select('id')
        .where({ instructorId: user.id })
        .all(),
      this.database.orm.public.Enrolment.select('courseId', 'status')
        .where({ learnerId: user.id })
        .all(),
    ]);
    const accessibleCourses = new Set(
      courses.filter((course) => courseIds.has(course.id)).map((course) => course.id),
    );
    for (const enrolment of enrolments) {
      if (
        courseIds.has(enrolment.courseId) &&
        (enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED')
      ) {
        accessibleCourses.add(enrolment.courseId);
      }
    }

    return accessibleCourses.size > 0;
  }
}
