import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { jest } from '@jest/globals';

import { FilesService } from './files.service.js';
import type { DatabaseService } from '../database/db.service.js';
import type { CloudinaryService } from '../common/cloudinary/cloudinary.service.js';
import type { R2StorageService } from './r2-storage.service.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';

function makeModel() {
  const query = {
    first: jest.fn(),
    all: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const model = {
    where: jest.fn(() => query),
    create: jest.fn(),
    select: jest.fn(() => ({ where: jest.fn(() => query) })),
  };
  return { model, query };
}

function makeDb() {
  const models = new Map<string, ReturnType<typeof makeModel>>();
  const get = (name: string) => {
    let m = models.get(name);
    if (!m) {
      m = makeModel();
      models.set(name, m);
    }
    return m;
  };
  const orm = {
    public: new Proxy(
      {},
      { get: (_target, prop: string) => get(prop).model },
    ),
  };
  return {
    orm,
    model: (name: string) => get(name),
  };
}

const instructor: AuthenticatedUser = {
  id: 'user-1',
  email: 'instructor@example.com',
  fullName: 'Instructor',
  role: 'INSTRUCTOR',
  emailVerified: true,
};

const student: AuthenticatedUser = {
  id: 'user-2',
  email: 'student@example.com',
  fullName: 'Student',
  role: 'STUDENT',
  emailVerified: true,
};

describe('FilesService', () => {
  let service: FilesService;
  let db: ReturnType<typeof makeDb>;
  let cloudinary: {
    createSignature: jest.Mock;
    verifyAsset: jest.Mock;
    destroyAsset: jest.Mock;
    folderFor: jest.Mock;
    listAssetIds: jest.Mock;
  };
  let r2: {
    createUploadUrl: jest.Mock;
    createDownloadUrl: jest.Mock;
    headObject: jest.Mock;
    readFirstBytes: jest.Mock;
    deleteObject: jest.Mock;
    createMultipartUpload: jest.Mock;
    createPartUploadUrl: jest.Mock;
    completeMultipartUpload: jest.Mock;
    abortMultipartUpload: jest.Mock;
  };

  beforeEach(() => {
    db = makeDb();
    cloudinary = {
      createSignature: jest.fn().mockReturnValue({ signature: 'sig', params: {} }),
      verifyAsset: jest.fn().mockResolvedValue({
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/riverpen-tutorials/profile-images/abc.jpg',
        bytes: 1234,
        format: 'jpg',
      }),
      destroyAsset: jest.fn().mockResolvedValue(undefined),
      folderFor: jest.fn((kind: string) => `riverpen-tutorials/${kind === 'profile-image' ? 'profile-images' : kind === 'course-cover' ? 'course-covers' : 'public'}`),
      listAssetIds: jest.fn().mockResolvedValue([]),
    };
    r2 = {
      createUploadUrl: jest.fn().mockResolvedValue('https://r2.example/put-signed'),
      createDownloadUrl: jest.fn().mockResolvedValue('https://r2.example/get-signed'),
      headObject: jest.fn(),
      readFirstBytes: jest.fn().mockResolvedValue(null),
      deleteObject: jest.fn().mockResolvedValue(undefined),
      createMultipartUpload: jest.fn().mockResolvedValue('upload-123'),
      createPartUploadUrl: jest.fn().mockResolvedValue('https://r2.example/part-signed'),
      completeMultipartUpload: jest.fn().mockResolvedValue(undefined),
      abortMultipartUpload: jest.fn().mockResolvedValue(undefined),
    };

    service = new FilesService(
      { orm: db.orm } as unknown as DatabaseService,
      cloudinary as unknown as CloudinaryService,
      r2 as unknown as R2StorageService,
    );
  });

  describe('initR2Upload', () => {
    it('creates a PENDING record and returns a single presigned PUT URL', async () => {
      db.model('Course').query.first.mockResolvedValue({ id: 'course-1', instructorId: 'user-1' });
      db.model('UploadedFile').model.create.mockImplementation(async (data: any) => ({ id: 'file-1', ...data }));

      const result = await service.initR2Upload(instructor, {
        fileName: 'slides.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1024,
        purpose: 'material',
        courseId: 'course-1',
      });

      expect(result.mode).toBe('single');
      expect(result.uploadUrl).toBe('https://r2.example/put-signed');
      const created = db.model('UploadedFile').model.create.mock.calls[0][0] as any;
      expect(created.provider).toBe('R2');
      expect(created.status).toBe('PENDING');
      expect(created.storageKey).toContain('private/courses/course-1/materials/');
      expect(created.storageKey).not.toContain('slides.pdf'.replace('.', ''));
      expect(r2.createUploadUrl).toHaveBeenCalledWith(
        created.storageKey,
        'application/pdf',
      );
    });

    it('rejects a content type that does not match the extension', async () => {
      await expect(
        service.initR2Upload(instructor, {
          fileName: 'evil.pdf',
          contentType: 'application/x-msdownload',
          sizeBytes: 100,
          purpose: 'material',
          courseId: 'course-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects files over the per-type size limit', async () => {
      await expect(
        service.initR2Upload(instructor, {
          fileName: 'huge.pdf',
          contentType: 'application/pdf',
          sizeBytes: 60 * 1024 * 1024,
          purpose: 'material',
          courseId: 'course-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('requires courseId and ownership for course materials', async () => {
      await expect(
        service.initR2Upload(instructor, {
          fileName: 'a.pdf',
          contentType: 'application/pdf',
          sizeBytes: 10,
          purpose: 'material',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      db.model('Course').query.first.mockResolvedValue({ id: 'course-1', instructorId: 'someone-else' });
      await expect(
        service.initR2Upload(instructor, {
          fileName: 'a.pdf',
          contentType: 'application/pdf',
          sizeBytes: 10,
          purpose: 'material',
          courseId: 'course-1',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows submissions without a course for any authenticated user', async () => {
      db.model('UploadedFile').model.create.mockImplementation(async (data: any) => ({ id: 'file-2', ...data }));
      const result = await service.initR2Upload(student, {
        fileName: 'essay.pdf',
        contentType: 'application/pdf',
        sizeBytes: 2048,
        purpose: 'submission',
      });
      expect(result.mode).toBe('single');
      const created = db.model('UploadedFile').model.create.mock.calls[0][0] as any;
      expect(created.storageKey).toContain(`private/submissions/${student.id}/`);
    });

    it('uses multipart for files above the threshold', async () => {
      db.model('Course').query.first.mockResolvedValue({ id: 'course-1', instructorId: 'user-1' });
      db.model('UploadedFile').model.create.mockImplementation(async (data: any) => ({ id: 'file-3', ...data }));
      db.model('UploadedFile').query.update.mockResolvedValue(undefined);

      const result = await service.initR2Upload(instructor, {
        fileName: 'lecture.mp4',
        contentType: 'video/mp4',
        sizeBytes: 300 * 1024 * 1024,
        purpose: 'material',
        courseId: 'course-1',
      });

      expect(result.mode).toBe('multipart');
      expect(result.uploadId).toBe('upload-123');
      expect(r2.createMultipartUpload).toHaveBeenCalled();
    });
  });

  describe('completeR2Upload', () => {
    const pendingRecord = {
      id: 'file-1',
      ownerId: 'user-1',
      provider: 'R2',
      status: 'PENDING',
      storageKey: 'private/courses/course-1/materials/uuid-slides.pdf',
      originalName: 'slides.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 5,
      uploadId: null,
      visibility: 'PRIVATE',
    };

    it('fails when the object does not exist yet', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue(pendingRecord);
      r2.headObject.mockResolvedValue(null);

      await expect(service.completeR2Upload(instructor, 'file-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects size or content-type mismatches and deletes the object', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue(pendingRecord);
      db.model('UploadedFile').query.update.mockResolvedValue(undefined);
      r2.headObject.mockResolvedValue({ ContentLength: 999, ContentType: 'application/pdf' });

      await expect(service.completeR2Upload(instructor, 'file-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(r2.deleteObject).toHaveBeenCalledWith(pendingRecord.storageKey);
    });

    it('rejects content whose magic bytes do not match', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue(pendingRecord);
      db.model('UploadedFile').query.update.mockResolvedValue(undefined);
      r2.headObject.mockResolvedValue({ ContentLength: 5, ContentType: 'application/pdf' });
      r2.readFirstBytes.mockResolvedValue(Buffer.from('MZ\x90\x00'));

      await expect(service.completeR2Upload(instructor, 'file-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(r2.deleteObject).toHaveBeenCalledWith(pendingRecord.storageKey);
    });

    it('marks the record COMPLETE on success', async () => {
      db.model('UploadedFile').query.first
        .mockResolvedValueOnce(pendingRecord)
        .mockResolvedValue({ ...pendingRecord, status: 'COMPLETE', sizeBytes: 5 });
      db.model('UploadedFile').query.update.mockResolvedValue(undefined);
      r2.headObject.mockResolvedValue({ ContentLength: 5, ContentType: 'application/pdf' });
      r2.readFirstBytes.mockResolvedValue(Buffer.from('%PDF-1.7'));

      const result = await service.completeR2Upload(instructor, 'file-1');

      expect(result.status).toBe('COMPLETE');
      expect(db.model('UploadedFile').query.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETE' }),
      );
    });

    it('forbids completing another user\'s upload', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue(pendingRecord);

      await expect(service.completeR2Upload(student, 'file-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('confirmCloudinaryUpload', () => {
    it('rejects public ids outside the expected folder', async () => {
      await expect(
        service.confirmCloudinaryUpload(instructor, {
          kind: 'profile-image',
          publicId: 'someone-else/image',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('creates a COMPLETE CLOUDINARY record after verification', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue(null);
      db.model('UploadedFile').model.create.mockImplementation(async (data: any) => ({ id: 'cf-1', ...data }));
      db.model('UploadedFile').query.all.mockResolvedValue([]);

      const result = await service.confirmCloudinaryUpload(instructor, {
        kind: 'profile-image',
        publicId: 'riverpen-tutorials/profile-images/abc',
        fileName: 'avatar.png',
      });

      expect(result.url).toContain('res.cloudinary.com');
      const created = db.model('UploadedFile').model.create.mock.calls[0][0] as any;
      expect(created.provider).toBe('CLOUDINARY');
      expect(created.status).toBe('COMPLETE');
      expect(cloudinary.verifyAsset).toHaveBeenCalledWith('profile-image', 'riverpen-tutorials/profile-images/abc');
    });

    it('is idempotent for an already-confirmed public id', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue({
        id: 'cf-1',
        status: 'COMPLETE',
        secureUrl: 'https://res.cloudinary.com/x.jpg',
        originalName: 'a.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 10,
        visibility: 'PUBLIC',
        provider: 'CLOUDINARY',
      });

      const result = await service.confirmCloudinaryUpload(instructor, {
        kind: 'profile-image',
        publicId: 'riverpen-tutorials/profile-images/abc',
      });
      expect(result.id).toBe('cf-1');
      expect(cloudinary.verifyAsset).not.toHaveBeenCalled();
    });
  });

  describe('resolvePrivateFile', () => {
    it('returns a presigned download URL for the owner', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue({
        id: 'file-1',
        ownerId: 'user-2',
        provider: 'R2',
        status: 'COMPLETE',
        visibility: 'PRIVATE',
        storageKey: 'private/submissions/user-2/x.pdf',
        originalName: 'x.pdf',
        mimeType: 'application/pdf',
      });

      const file = await service.resolvePrivateFile(student, 'file-1');
      expect(file.redirectUrl).toBe('https://r2.example/get-signed');
      expect(r2.createDownloadUrl).toHaveBeenCalledWith(
        'private/submissions/user-2/x.pdf',
        expect.objectContaining({ fileName: 'x.pdf' }),
      );
    });

    it('denies unrelated users', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue({
        id: 'file-1',
        ownerId: 'user-9',
        provider: 'R2',
        status: 'COMPLETE',
        visibility: 'PRIVATE',
        storageKey: 'private/x',
        originalName: 'x.pdf',
        mimeType: 'application/pdf',
      });
      db.model('LearningResource').query.all.mockResolvedValue([]);
      db.model('Lesson').query.all.mockResolvedValue([]);
      db.model('AssignmentSubmission').query.all.mockResolvedValue([]);

      await expect(service.resolvePrivateFile(student, 'file-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('deleteFile', () => {
    it('deletes the R2 object and marks the record DELETED', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue({
        id: 'file-1',
        ownerId: 'user-1',
        provider: 'R2',
        status: 'COMPLETE',
        storageKey: 'private/x',
        publicId: null,
      });
      db.model('UploadedFile').query.update.mockResolvedValue(undefined);

      await service.deleteFile(instructor, 'file-1');

      expect(r2.deleteObject).toHaveBeenCalledWith('private/x');
      expect(db.model('UploadedFile').query.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'DELETED' }),
      );
    });

    it('forbids deleting another user\'s file', async () => {
      db.model('UploadedFile').query.first.mockResolvedValue({
        id: 'file-1',
        ownerId: 'user-9',
        provider: 'R2',
        status: 'COMPLETE',
      });

      await expect(service.deleteFile(student, 'file-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('cleanupCloudinaryOrphans', () => {
    it('dry-runs by default and reports orphans without deleting', async () => {
      cloudinary.listAssetIds.mockResolvedValue([
        'riverpen-tutorials/public/keep',
        'riverpen-tutorials/public/orphan',
      ]);
      db.model('UploadedFile').query.all.mockResolvedValue([
        { publicId: 'riverpen-tutorials/public/keep', status: 'COMPLETE' },
      ]);

      const result = await service.cleanupCloudinaryOrphans();

      expect(result.dryRun).toBe(true);
      expect(result.orphanCount).toBe(1);
      expect(result.orphans).toEqual(['riverpen-tutorials/public/orphan']);
      expect(cloudinary.destroyAsset).not.toHaveBeenCalled();
    });

    it('deletes only unreferenced assets inside the riverpen-tutorials folder', async () => {
      cloudinary.listAssetIds.mockResolvedValue([
        'riverpen-tutorials/public/keep',
        'riverpen-tutorials/public/orphan',
        'riverpen-tutorials/course-covers/orphan-2',
        'riverpen-tutorials/public/deleted-record',
        'someone-elses-folder/asset',
      ]);
      db.model('UploadedFile').query.all.mockResolvedValue([
        { publicId: 'riverpen-tutorials/public/keep', status: 'COMPLETE' },
        { publicId: 'riverpen-tutorials/public/deleted-record', status: 'DELETED' },
      ]);

      const result = await service.cleanupCloudinaryOrphans(false);

      expect(result.deleted).toBe(3);
      expect(cloudinary.destroyAsset).toHaveBeenCalledTimes(3);
      expect(cloudinary.destroyAsset).toHaveBeenCalledWith('riverpen-tutorials/public/orphan');
      expect(cloudinary.destroyAsset).toHaveBeenCalledWith('riverpen-tutorials/course-covers/orphan-2');
      expect(cloudinary.destroyAsset).toHaveBeenCalledWith('riverpen-tutorials/public/deleted-record');
      expect(cloudinary.destroyAsset).not.toHaveBeenCalledWith('riverpen-tutorials/public/keep');
      expect(cloudinary.destroyAsset).not.toHaveBeenCalledWith('someone-elses-folder/asset');
    });
  });
});
