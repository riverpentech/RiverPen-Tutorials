import { BadRequestException } from '@nestjs/common';
import path from 'node:path';

export const PUBLIC_MAX_BYTES = 10 * 1024 * 1024;
export const PRIVATE_MAX_BYTES = 25 * 1024 * 1024;
export const MULTIPART_THRESHOLD_BYTES = 100 * 1024 * 1024;

export const ALLOWED_EXTENSIONS = new Set([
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
  '.mov',
  '.mp3',
  '.wav',
]);

export const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.zip': 'application/zip',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav']);
const OFFICE_EXTENSIONS = new Set([
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.zip',
]);

export function maxBytesForExtension(ext: string): number {
  if (VIDEO_EXTENSIONS.has(ext)) return 2 * 1024 * 1024 * 1024;
  if (AUDIO_EXTENSIONS.has(ext)) return 100 * 1024 * 1024;
  if (OFFICE_EXTENSIONS.has(ext)) return 50 * 1024 * 1024;
  if (ext === '.pdf') return 50 * 1024 * 1024;
  return 10 * 1024 * 1024;
}

export function extensionForFileName(fileName: string): string {
  const ext = path.extname(fileName || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new BadRequestException(
      `File type "${ext || 'unknown'}" is not permitted.`,
    );
  }
  return ext;
}

export function mimeTypeForExtension(ext: string): string {
  return CONTENT_TYPES[ext];
}

/**
 * Validates that a client-declared content type is consistent with the file
 * extension. Declared types may carry parameters (e.g. `; charset=utf-8`).
 */
export function assertDeclaredContentType(
  ext: string,
  declaredContentType: string,
): void {
  const expected = CONTENT_TYPES[ext]?.split(';')[0];
  const declared = declaredContentType.split(';')[0].trim().toLowerCase();
  if (expected !== declared) {
    throw new BadRequestException(
      `Content type "${declaredContentType}" does not match file extension "${ext}".`,
    );
  }
}

export function assertSizeWithinLimit(ext: string, sizeBytes: number): void {
  const max = maxBytesForExtension(ext);
  if (sizeBytes > max) {
    throw new BadRequestException(
      `File exceeds the ${Math.round(max / (1024 * 1024))} MB limit for this file type.`,
    );
  }
}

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
  '.mov': (buffer) => buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp' && buffer.subarray(8, 12).toString('ascii') === 'qt  ',
  '.mp4': (buffer) => buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp',
  '.webm': (buffer) => buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
  '.wav': (buffer) => buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WAVE',
  '.mp3': (buffer) => buffer.subarray(0, 3).toString('ascii') === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0),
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

export function verifyMagicBytes(buffer: Buffer, ext: string): boolean {
  const check = SIGNATURES[ext];
  if (check) return check(buffer);
  return ['.txt', '.md', '.csv'].includes(ext) && isTextFile(buffer);
}

export function sanitizeFileName(fileName: string): string {
  const base = path.basename(fileName || 'file').replace(/[^\w.\- ]+/g, '_');
  return base.slice(0, 120) || 'file';
}
