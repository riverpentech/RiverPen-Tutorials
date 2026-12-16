import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { RateLimit } from '../common/rate-limit/rate-limit.decorators.js';
import { FilesService, type ResolvedFile } from './files.service.js';
import {
  CloudinaryCleanupDto,
  CloudinaryConfirmDto,
  CloudinarySignatureDto,
  R2CompleteUploadDto,
  R2InitUploadDto,
  R2MultipartAbortDto,
  R2MultipartCompleteDto,
  R2MultipartInitDto,
  R2MultipartPartDto,
} from './files.dto.js';

function fileDisposition(mimeType: string, fileName: string): string {
  const inline =
    mimeType.startsWith('image/') ||
    mimeType.startsWith('audio/') ||
    mimeType.startsWith('video/') ||
    mimeType === 'application/pdf';
  const safeName = fileName.replace(/[\r\n"\\]/g, '_');
  return `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`;
}

function sendResolvedFile(
  response: Response,
  file: ResolvedFile,
): StreamableFile | undefined {
  if (file.redirectUrl) {
    response.redirect(HttpStatus.FOUND, file.redirectUrl);
    return undefined;
  }
  if (!file.stream) {
    return undefined;
  }
  response.setHeader('Content-Type', file.mimeType);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Disposition', fileDisposition(file.mimeType, file.fileName));
  return new StreamableFile(file.stream);
}

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  // ---------------------------------------------------------------
  // Cloudinary — signed direct uploads for public assets
  // ---------------------------------------------------------------

  @Post('cloudinary/signature')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 20, window: '60 s' })
  @ApiOperation({ summary: 'Get a signed Cloudinary upload payload for a public image asset' })
  cloudinarySignature(@Body() input: CloudinarySignatureDto) {
    return this.files.createCloudinarySignature(input.kind);
  }

  @Post('cloudinary/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 20, window: '60 s' })
  @ApiOperation({ summary: 'Confirm a completed Cloudinary direct upload' })
  cloudinaryConfirm(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CloudinaryConfirmDto,
  ) {
    return this.files.confirmCloudinaryUpload(user, input);
  }

  @Post('cloudinary/cleanup-orphans')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @RateLimit({ limit: 5, window: '60 s' })
  @ApiOperation({
    summary: 'Admin: delete Cloudinary assets under riverpen-tutorials/ with no database record (dry-run by default)',
  })
  cleanupCloudinaryOrphans(@Body() input: CloudinaryCleanupDto) {
    return this.files.cleanupCloudinaryOrphans(input.dryRun !== false);
  }

  // ---------------------------------------------------------------
  // Cloudflare R2 — direct uploads for private materials
  // ---------------------------------------------------------------

  @Post('uploads/init')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 30, window: '60 s' })
  @ApiOperation({ summary: 'Initialize a direct-to-R2 upload (single PUT or multipart)' })
  initUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2InitUploadDto,
  ) {
    return this.files.initR2Upload(user, input);
  }

  @Post('uploads/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 30, window: '60 s' })
  @ApiOperation({ summary: 'Confirm a completed single-part R2 upload' })
  completeUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2CompleteUploadDto,
  ) {
    return this.files.completeR2Upload(user, input.fileId);
  }

  @Post('uploads/multipart/init')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 10, window: '60 s' })
  @ApiOperation({ summary: 'Initialize a multipart R2 upload for large files' })
  initMultipart(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2MultipartInitDto,
  ) {
    return this.files.initR2Upload(user, input, true);
  }

  @Post('uploads/multipart/part')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 120, window: '60 s' })
  @ApiOperation({ summary: 'Get a presigned URL for one multipart part' })
  multipartPart(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2MultipartPartDto,
  ) {
    return this.files.createPartUploadUrl(user, input.fileId, input.partNumber);
  }

  @Post('uploads/multipart/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 10, window: '60 s' })
  @ApiOperation({ summary: 'Complete a multipart R2 upload' })
  multipartComplete(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2MultipartCompleteDto,
  ) {
    return this.files.completeMultipartUpload(
      user,
      input.fileId,
      input.uploadId,
      (input.parts ?? []).map((part) => ({
        partNumber: part.partNumber,
        etag: part.etag,
      })),
    );
  }

  @Post('uploads/multipart/abort')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @RateLimit({ limit: 10, window: '60 s' })
  @ApiOperation({ summary: 'Abort an unfinished multipart R2 upload' })
  multipartAbort(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: R2MultipartAbortDto,
  ) {
    return this.files.abortMultipartUpload(user, input.fileId, input.uploadId);
  }

  // ---------------------------------------------------------------
  // Reads — redirect to provider URLs or stream legacy local files
  // ---------------------------------------------------------------

  @Delete(':fileId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete an uploaded file and its stored object' })
  deleteFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId') fileId: string,
  ) {
    return this.files.deleteFile(user, fileId);
  }

  @Get('private/:fileId')
  @UseGuards(JwtAuthGuard)
  async getPrivateFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePrivateFile(user, fileId);
    const result = sendResolvedFile(response, file);
    if (result) return result;
  }

  @Get('preview/:fileId')
  async getPreviewFile(
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePreviewFile(fileId);
    response.setHeader('Cache-Control', 'public, max-age=300');
    const result = sendResolvedFile(response, file);
    if (result) {
      response.setHeader('X-Content-Type-Options', 'nosniff');
      return result;
    }
  }

  @Get(':fileId')
  async getPublicFile(
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePublicFile(fileId);
    response.setHeader('Cache-Control', 'public, max-age=3600');
    const result = sendResolvedFile(response, file);
    if (result) {
      response.setHeader('X-Content-Type-Options', 'nosniff');
      return result;
    }
  }
}
