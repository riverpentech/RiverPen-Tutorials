import {
  Controller,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { FilesService, type UploadedMultipartFile } from './files.service.js';

function fileDisposition(mimeType: string, fileName: string): string {
  const inline =
    mimeType.startsWith('image/') ||
    mimeType.startsWith('audio/') ||
    mimeType.startsWith('video/') ||
    mimeType === 'application/pdf';
  const safeName = fileName.replace(/[\r\n"\\]/g, '_');
  return `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`;
}

@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  uploadPublic(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedMultipartFile | undefined,
  ) {
    return this.files.saveUpload(user, file, 'PUBLIC');
  }

  @Post('upload-private')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 25 * 1024 * 1024 } }),
  )
  uploadPrivate(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedMultipartFile | undefined,
  ) {
    return this.files.saveUpload(user, file, 'PRIVATE');
  }

  @Get('private/:fileId')
  @UseGuards(JwtAuthGuard)
  async getPrivateFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePrivateFile(user, fileId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Disposition', fileDisposition(file.mimeType, file.fileName));
    return new StreamableFile(file.stream);
  }

  @Get('preview/:fileId')
  async getPreviewFile(
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePreviewFile(fileId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'public, max-age=300');
    response.setHeader('Content-Disposition', fileDisposition(file.mimeType, file.fileName));
    return new StreamableFile(file.stream);
  }

  @Get(':fileId')
  async getPublicFile(
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const file = await this.files.resolvePublicFile(fileId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'public, max-age=3600');
    response.setHeader('Content-Disposition', fileDisposition(file.mimeType, file.fileName));
    return new StreamableFile(file.stream);
  }
}
