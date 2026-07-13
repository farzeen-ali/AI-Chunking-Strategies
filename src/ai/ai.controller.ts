import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AiService } from './ai.service';
import { IngestionResult } from './interfaces/pipeline.interfaces';

const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 20;

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
      fileFilter: (_req, file, callback) => {
        if (file.mimetype !== 'application/pdf') {
          callback(new BadRequestException('Only PDF files are supported.'), false);
          return;
        }
        callback(null, true);
      },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File): Promise<IngestionResult> {
    if (!file) {
      throw new BadRequestException('No file was uploaded. Attach a PDF under the "file" field.');
    }

    return this.aiService.processDocument(file);
  }
}
