import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';

export type UploadedMultipartFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const PUBLIC_MAX_BYTES = 10 * 1024 * 1024;
const PRIVATE_MAX_BYTES = 25 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.txt',
  '.md',
  '.csv',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.zip',
  '.mp4',
  '.webm',
  '.mp3',
  '.wav',
]);

const SIGNATURES: Record<string, (buffer: Buffer) => boolean> = {
  '.png': (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  '.jpg': (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  '.jpeg': (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  '.gif': (buffer) => buffer.subarray(0, 3).toString('ascii') === 'GIF',
  '.webp': (buffer) => buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP',
  '.pdf': (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-',
  '.zip': (buffer) =>
    buffer.length >= 4 &&
    [0x04034b50, 0x06054b50, 0x08074b50].includes(buffer.readUInt32LE(0)),
  '.docx': (buffer) => buffer.subarray(0, 2).equals(Buffer.from([0x50, 0x4b])),
  '.pptx': (buffer) => buffer.subarray(0, 2).equals(Buffer.from([0x50, 0x4b])),
  '.xlsx': (buffer) => buffer.subarray(0, 2).equals(Buffer.from([0x50, 0x4b])),
  '.doc': (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  '.ppt': (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  '.xls': (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  '.mp4': (buffer) => buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp',
  '.webm': (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
  '.wav': (buffer) => buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WAVE',
  '.mp3': (buffer) => buffer.subarray(0, 3).toString('ascii') === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0),
};

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.zip': 'application/zip', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

function isTextFile(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
}

@Injectable()
export class FilesService {
  private readonly uploadRoot = path.resolve(process.cwd(), 'uploads');

  constructor(private readonly database: DatabaseService) {}

  async saveUpload(
    user: AuthenticatedUser,
    file: UploadedMultipartFile | undefined,
    visibility: 'PUBLIC' | 'PRIVATE',
  ) {
    if (!file || !file.buffer || file.size <= 0) {
      throw new BadRequestException('A non-empty file is required.');
    }

    const maxBytes =
      visibility === 'PUBLIC' ? PUBLIC_MAX_BYTES : PRIVATE_MAX_BYTES;
    if (file.size > maxBytes) {
      throw new BadRequestException(
        `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
      );
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        `File type "${ext || 'unknown'}" is not permitted.`,
      );
    }

    const validContent = SIGNATURES[ext]?.(file.buffer) ??
      (['.txt', '.md', '.csv'].includes(ext) && isTextFile(file.buffer));
    if (!validContent) {
      throw new BadRequestException('The uploaded file content does not match its file type.');
    }

    const subDir = visibility === 'PUBLIC' ? 'public' : 'private';
    const targetDir = path.join(this.uploadRoot, subDir);
    await mkdir(targetDir, { recursive: true });

    const storageKey = `${subDir}/${randomUUID()}${ext}`;
    const fullPath = path.resolve(this.uploadRoot, storageKey);
    if (!fullPath.startsWith(this.uploadRoot + path.sep)) {
      throw new BadRequestException('Invalid storage path.');
    }

    await writeFile(fullPath, file.buffer);

    const record = await this.database.orm.public.UploadedFile.create({
      ownerId: user.id,
      visibility,
      originalName: path.basename(file.originalname || `file${ext}`),
      mimeType: CONTENT_TYPES[ext],
      sizeBytes: file.size,
      storageKey,
    });

    const url =
      visibility === 'PUBLIC'
        ? `/api/v1/files/${record.id}`
        : `/api/v1/files/private/${record.id}`;

    return {
      id: record.id,
      url,
      fileName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      visibility: record.visibility,
    };
  }

  async resolvePublicFile(fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
      visibility: 'PUBLIC',
    }).first();
    if (!record) {
      throw new NotFoundException('File not found.');
    }

    return this.prepareStream(record);
  }

  async resolvePreviewFile(fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({ id: fileId }).first();
    if (!record) throw new NotFoundException('File not found.');
    if (record.visibility !== 'PUBLIC') {
      const privateUrl = `/api/v1/files/private/${record.id}`;
      const lessons = await Promise.all([
        this.database.orm.public.Lesson.select('courseId')
          .where({ mediaUrl: record.id, isFreePreview: true })
          .all(),
        this.database.orm.public.Lesson.select('courseId')
          .where({ mediaUrl: privateUrl, isFreePreview: true })
          .all(),
      ]);
      const courseIds = new Set(lessons.flat().map((lesson) => lesson.courseId));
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
    return this.prepareStream(record);
  }

  async resolvePrivateFile(user: AuthenticatedUser, fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
    }).first();
    if (!record) {
      throw new NotFoundException('File not found.');
    }

    if (record.visibility !== 'PUBLIC' && !(await this.canReadPrivateFile(user, record))) {
      throw new ForbiddenException('You do not have access to this file.');
    }

    return this.prepareStream(record);
  }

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

  private async prepareStream(record: {
    originalName: string;
    mimeType: string;
    storageKey: string;
  }) {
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
}
