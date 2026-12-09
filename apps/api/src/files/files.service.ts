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
      mimeType: file.mimetype || 'application/octet-stream',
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

  async resolvePrivateFile(user: AuthenticatedUser, fileId: string) {
    const record = await this.database.orm.public.UploadedFile.where({
      id: fileId,
    }).first();
    if (!record) {
      throw new NotFoundException('File not found.');
    }

    if (
      record.visibility !== 'PUBLIC' &&
      record.ownerId !== user.id &&
      user.role !== 'ADMIN' &&
      user.role !== 'INSTRUCTOR'
    ) {
      throw new ForbiddenException('You do not have access to this file.');
    }

    return this.prepareStream(record);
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
