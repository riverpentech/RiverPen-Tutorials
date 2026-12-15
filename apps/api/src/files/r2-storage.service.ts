import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Readable } from 'node:stream';

const UPLOAD_URL_TTL_SECONDS = 15 * 60;
const DOWNLOAD_URL_TTL_SECONDS = 10 * 60;
const PART_URL_TTL_SECONDS = 15 * 60;

export interface PresignedDownloadOptions {
  fileName: string;
  mimeType: string;
  inline?: boolean;
}

function requiredEnv(config: ConfigService, name: string): string {
  const value = config.get<string>(name);
  if (!value) {
    throw new Error(`${name} must be configured for R2 storage.`);
  }
  return value;
}

function contentDisposition(
  options: PresignedDownloadOptions,
): string {
  const safeName = options.fileName.replace(/[\r\n"\\]/g, '_');
  const disposition = options.inline === false ? 'attachment' : 'inline';
  return `${disposition}; filename="${safeName}"`;
}

@Injectable()
export class R2StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    const accountId = requiredEnv(config, 'R2_ACCOUNT_ID');
    this.bucket = requiredEnv(config, 'R2_BUCKET_NAME');

    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: requiredEnv(config, 'R2_ACCESS_KEY_ID'),
        secretAccessKey: requiredEnv(config, 'R2_SECRET_ACCESS_KEY'),
      },
    });
  }

  async createUploadUrl(
    key: string,
    contentType: string,
    expiresInSeconds = UPLOAD_URL_TTL_SECONDS,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  async createDownloadUrl(
    key: string,
    options: PresignedDownloadOptions,
    expiresInSeconds = DOWNLOAD_URL_TTL_SECONDS,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentType: options.mimeType,
        ResponseContentDisposition: contentDisposition(options),
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  async headObject(key: string) {
    try {
      return await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
    } catch {
      return null;
    }
  }

  /**
   * Reads the first `length` bytes of an object so callers can verify magic
   * bytes against the declared content type.
   */
  async readFirstBytes(
    key: string,
    length = 16,
  ): Promise<Buffer | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Range: `bytes=0-${length - 1}`,
        }),
      );
      const body = result.Body as Readable | undefined;
      if (!body) return null;
      const chunks: Buffer[] = [];
      for await (const chunk of body) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async createMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<string> {
    const result = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
    );
    if (!result.UploadId) {
      throw new Error('R2 did not return a multipart upload id.');
    }
    return result.UploadId;
  }

  async createPartUploadUrl(
    key: string,
    uploadId: string,
    partNumber: number,
    expiresInSeconds = PART_URL_TTL_SECONDS,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new UploadPartCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        PartNumber: partNumber,
      }),
      { expiresIn: expiresInSeconds },
    );
  }

  async completeMultipartUpload(
    key: string,
    uploadId: string,
    parts: { ETag: string; PartNumber: number }[],
  ): Promise<void> {
    await this.client.send(
      new CompleteMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      }),
    );
  }

  async abortMultipartUpload(key: string, uploadId: string): Promise<void> {
    await this.client.send(
      new AbortMultipartUploadCommand({
        Bucket: this.bucket,
        Key: key,
        UploadId: uploadId,
      }),
    );
  }
}
