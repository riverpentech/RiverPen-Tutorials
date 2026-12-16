import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

export type CloudinaryAssetKind = 'profile-image' | 'course-cover' | 'public';

export interface CloudinaryKindConfig {
  folder: string;
  maxBytes: number;
  formats: string[];
}

export const CLOUDINARY_KINDS: Record<CloudinaryAssetKind, CloudinaryKindConfig> = {
  'profile-image': {
    folder: 'profile-images',
    maxBytes: 5 * 1024 * 1024,
    formats: ['jpg', 'jpeg', 'png', 'webp'],
  },
  'course-cover': {
    folder: 'course-covers',
    maxBytes: 10 * 1024 * 1024,
    formats: ['jpg', 'jpeg', 'png', 'webp'],
  },
  public: {
    folder: 'public',
    maxBytes: 10 * 1024 * 1024,
    formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  },
};

export const CLOUDINARY_ROOT_FOLDER = 'riverpen-tutorials';

function requiredEnv(config: ConfigService, name: string): string {
  const value = config.get<string>(name);
  if (!value) {
    throw new Error(`${name} must be configured for Cloudinary uploads.`);
  }
  return value;
}

@Injectable()
export class CloudinaryService {
  readonly cloudName: string;
  readonly apiKey: string;
  private readonly apiSecret: string;

  constructor(config: ConfigService) {
    this.cloudName = requiredEnv(config, 'CLOUDINARY_CLOUD_NAME');
    this.apiKey = requiredEnv(config, 'CLOUDINARY_API_KEY');
    this.apiSecret = requiredEnv(config, 'CLOUDINARY_API_SECRET');

    cloudinary.config({
      cloud_name: this.cloudName,
      api_key: this.apiKey,
      api_secret: this.apiSecret,
      secure: true,
    });
  }

  folderFor(kind: CloudinaryAssetKind): string {
    return `${CLOUDINARY_ROOT_FOLDER}/${CLOUDINARY_KINDS[kind].folder}`;
  }

  kindConfig(kind: CloudinaryAssetKind): CloudinaryKindConfig {
    return CLOUDINARY_KINDS[kind];
  }

  /**
   * Builds the params a browser must send to Cloudinary's signed upload
   * endpoint. The API secret never leaves the server; `signature` covers
   * `params` plus the timestamp.
   */
  createSignature(kind: CloudinaryAssetKind) {
    const config = CLOUDINARY_KINDS[kind];
    const params: Record<string, string | number> = {
      timestamp: Math.round(Date.now() / 1000),
      folder: this.folderFor(kind),
      allowed_formats: config.formats.join(','),
    };

    const signature = cloudinary.utils.api_sign_request(params, this.apiSecret);

    return {
      cloudName: this.cloudName,
      apiKey: this.apiKey,
      signature,
      params,
      uploadUrl: `https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`,
      expiresInSeconds: 3600,
    };
  }

  /**
   * Verifies that an uploaded asset exists in our Cloudinary account and that
   * its format and size satisfy the kind's limits.
   */
  async verifyAsset(
    kind: CloudinaryAssetKind,
    publicId: string,
  ): Promise<{ secureUrl: string; bytes: number; format: string }> {
    const config = CLOUDINARY_KINDS[kind];

    const resource = (await cloudinary.api.resource(publicId, {
      type: 'upload',
    })) as {
      public_id?: string;
      secure_url?: string;
      bytes?: number;
      format?: string;
      resource_type?: string;
    };

    if (
      !resource.public_id ||
      resource.resource_type !== 'image' ||
      !resource.secure_url
    ) {
      throw new Error('Uploaded asset was not found in Cloudinary.');
    }

    const format = (resource.format ?? '').toLowerCase();
    if (!config.formats.includes(format)) {
      throw new Error(`Uploaded asset format "${format}" is not permitted.`);
    }

    const bytes = resource.bytes ?? 0;
    if (bytes <= 0 || bytes > config.maxBytes) {
      throw new Error(
        `Uploaded asset exceeds the ${Math.round(config.maxBytes / (1024 * 1024))} MB limit.`,
      );
    }

    return { secureUrl: resource.secure_url, bytes, format };
  }

  async destroyAsset(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { type: 'upload' });
  }

  /**
   * Lists every asset public_id under the riverpen-tutorials/ root folder.
   * Paginates through the full folder — never touches other folders.
   */
  async listAssetIds(): Promise<string[]> {
    const ids: string[] = [];
    let nextCursor: string | undefined;

    do {
      const result = (await cloudinary.api.resources({
        type: 'upload',
        prefix: `${CLOUDINARY_ROOT_FOLDER}/`,
        max_results: 500,
        ...(nextCursor ? { next_cursor: nextCursor } : {}),
      })) as {
        resources?: { public_id?: string }[];
        next_cursor?: string;
      };

      for (const resource of result.resources ?? []) {
        if (resource.public_id) ids.push(resource.public_id);
      }
      nextCursor = result.next_cursor;
    } while (nextCursor);

    return ids;
  }
}
