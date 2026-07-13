import { Injectable } from '@nestjs/common';
import { PdfParserService } from './pipeline/pdf-parser.service';
import { MarkdownConverterService } from './pipeline/markdown-converter.service';
import { MetadataExtractorService } from './pipeline/metadata-extractor.service';
import { DocumentCleanerService } from './pipeline/document-cleaner.service';
import { RecursiveChunkerService } from './pipeline/recursive-chunker.service';
import { SemanticChunkerService } from './pipeline/semantic-chunker.service';
import { ParentChildMapperService } from './pipeline/parent-child-mapper.service';
import { GeminiSummarizerService } from './pipeline/gemini-summarizer.service';
import { IngestionResult, ProcessingStageKey, ProcessingStep } from './interfaces/pipeline.interfaces';

const STAGE_LABELS: Record<ProcessingStageKey, string> = {
  upload: 'Uploading PDF',
  parsing: 'Parsing PDF',
  markdown: 'Converting to Markdown',
  metadata: 'Extracting Metadata',
  cleaning: 'Cleaning Document',
  recursiveChunking: 'Generating Recursive Chunks',
  semanticChunking: 'Generating Semantic Chunks',
  parentChild: 'Building Parent-Child Tree',
  geminiSummary: 'Generating Gemini Summary',
  completed: 'Completed',
};

@Injectable()
export class AiService {
  constructor(
    private readonly pdfParser: PdfParserService,
    private readonly markdownConverter: MarkdownConverterService,
    private readonly metadataExtractor: MetadataExtractorService,
    private readonly documentCleaner: DocumentCleanerService,
    private readonly recursiveChunker: RecursiveChunkerService,
    private readonly semanticChunker: SemanticChunkerService,
    private readonly parentChildMapper: ParentChildMapperService,
    private readonly geminiSummarizer: GeminiSummarizerService,
  ) {}

  async processDocument(file: Express.Multer.File): Promise<IngestionResult> {
    const processingLog: ProcessingStep[] = [];

    processingLog.push(
      this.recordStep('upload', () => `Received "${file.originalname}" (${Math.round(file.size / 1024)} KB)`),
    );

    const parsed = await this.timeAsync('parsing', processingLog, () => this.pdfParser.parse(file.buffer));

    const converted = await this.timeAsync('markdown', processingLog, async () =>
      this.markdownConverter.convert(parsed.text),
    );

    const metadata = await this.timeAsync('metadata', processingLog, async () =>
      this.metadataExtractor.extract({
        fileName: file.originalname,
        fileSizeBytes: file.size,
        pageCount: parsed.pageCount,
        markdown: converted.markdown,
        headingCount: converted.headingCount,
      }),
    );

    const cleanedMarkdown = await this.timeAsync('cleaning', processingLog, async () =>
      this.documentCleaner.clean(converted.markdown),
    );

    const recursiveChunks = await this.timeAsync('recursiveChunking', processingLog, async () =>
      this.recursiveChunker.chunk(cleanedMarkdown, metadata.title),
    );

    const semanticChunks = await this.timeAsync('semanticChunking', processingLog, async () =>
      this.semanticChunker.chunk(cleanedMarkdown, metadata.title),
    );

    const parentChildTree = await this.timeAsync('parentChild', processingLog, async () =>
      this.parentChildMapper.map(cleanedMarkdown, metadata.title, recursiveChunks),
    );

    const summary = await this.timeAsync('geminiSummary', processingLog, () =>
      this.geminiSummarizer.summarize(cleanedMarkdown, metadata.title),
    );

    processingLog.push(this.recordStep('completed', () => 'All pipeline stages finished successfully'));

    const stats = {
      recursiveChunkCount: recursiveChunks.length,
      semanticChunkCount: semanticChunks.length,
      parentCount: parentChildTree.length,
      childCount: parentChildTree.reduce((sum, p) => sum + p.childChunks.length, 0),
      avgRecursiveChunkChars: this.average(recursiveChunks.map((c) => c.charCount)),
      avgSemanticChunkChars: this.average(semanticChunks.map((c) => c.charCount)),
      avgChildrenPerParent: this.average(parentChildTree.map((p) => p.childChunks.length)),
    };

    return {
      fileName: file.originalname,
      rawText: parsed.text,
      markdown: converted.markdown,
      cleanedMarkdown,
      metadata,
      recursiveChunks,
      semanticChunks,
      parentChildTree,
      summary,
      stats,
      processingLog,
    };
  }

  private async timeAsync<T>(
    key: ProcessingStageKey,
    log: ProcessingStep[],
    fn: () => Promise<T>,
  ): Promise<T> {
    const start = Date.now();
    const result = await fn();
    log.push({
      key,
      label: STAGE_LABELS[key],
      status: 'completed',
      message: this.describeResult(key, result),
      durationMs: Date.now() - start,
    });
    return result;
  }

  private recordStep(key: ProcessingStageKey, message: () => string): ProcessingStep {
    return { key, label: STAGE_LABELS[key], status: 'completed', message: message(), durationMs: 0 };
  }

  private describeResult(key: ProcessingStageKey, result: unknown): string {
    switch (key) {
      case 'parsing':
        return `Extracted ${(result as { text: string }).text.length.toLocaleString()} characters`;
      case 'markdown':
        return `Detected ${(result as { headingCount: number }).headingCount} headings`;
      case 'metadata':
        return `Title: "${(result as { title: string }).title}"`;
      case 'cleaning':
        return `Cleaned document is ${(result as string).length.toLocaleString()} characters`;
      case 'recursiveChunking':
        return `Created ${(result as unknown[]).length} recursive chunks`;
      case 'semanticChunking':
        return `Created ${(result as unknown[]).length} semantic chunks`;
      case 'parentChild':
        return `Built ${(result as unknown[]).length} parent sections`;
      case 'geminiSummary':
        return 'Summary generated';
      default:
        return 'Done';
    }
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
  }
}
