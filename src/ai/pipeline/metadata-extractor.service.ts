import { Injectable } from '@nestjs/common';
import { DocumentMetadata } from '../interfaces/pipeline.interfaces';
import { countWords, estimateReadingTimeMinutes, detectLanguageHeuristic } from '../utils/text.utils';

@Injectable()
export class MetadataExtractorService {
  extract(params: {
    fileName: string;
    fileSizeBytes: number;
    pageCount: number;
    markdown: string;
    headingCount: number;
  }): DocumentMetadata {
    const { fileName, fileSizeBytes, pageCount, markdown, headingCount } = params;

    const wordCount = countWords(markdown);
    const charCount = markdown.length;
    const title = this.extractTitle(markdown, fileName);

    return {
      fileName,
      fileSizeKB: Math.round((fileSizeBytes / 1024) * 10) / 10,
      pageCount,
      wordCount,
      charCount,
      estimatedReadingTimeMinutes: estimateReadingTimeMinutes(wordCount),
      headingCount,
      language: detectLanguageHeuristic(markdown),
      title,
      createdAt: new Date().toISOString(),
    };
  }

  private extractTitle(markdown: string, fileName: string): string {
    const firstHeadingMatch = markdown.match(/^#{1,2}\s+(.+)$/m);
    if (firstHeadingMatch) return firstHeadingMatch[1].trim();

    return fileName.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim();
  }
}
