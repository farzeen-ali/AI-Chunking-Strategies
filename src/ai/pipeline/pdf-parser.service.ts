import { Injectable, BadRequestException } from '@nestjs/common';
// pdf-parse ships as CommonJS with no default-export typings for this import style.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse');

export interface ParsedPdf {
  text: string;
  pageCount: number;
}

@Injectable()
export class PdfParserService {
  async parse(buffer: Buffer): Promise<ParsedPdf> {
    try {
      const result = await pdfParse(buffer);
      const text = (result.text || '').trim();

      if (!text) {
        throw new BadRequestException(
          'No extractable text was found in this PDF. Scanned/image-only PDFs are not supported yet.',
        );
      }

      return {
        text,
        pageCount: result.numpages || 1,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(`Failed to parse PDF: ${(error as Error).message}`);
    }
  }
}
