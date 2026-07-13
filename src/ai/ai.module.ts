import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { PdfParserService } from './pipeline/pdf-parser.service';
import { MarkdownConverterService } from './pipeline/markdown-converter.service';
import { MetadataExtractorService } from './pipeline/metadata-extractor.service';
import { DocumentCleanerService } from './pipeline/document-cleaner.service';
import { RecursiveChunkerService } from './pipeline/recursive-chunker.service';
import { SemanticChunkerService } from './pipeline/semantic-chunker.service';
import { ParentChildMapperService } from './pipeline/parent-child-mapper.service';
import { GeminiSummarizerService } from './pipeline/gemini-summarizer.service';

@Module({
  controllers: [AiController],
  providers: [
    AiService,
    PdfParserService,
    MarkdownConverterService,
    MetadataExtractorService,
    DocumentCleanerService,
    RecursiveChunkerService,
    SemanticChunkerService,
    ParentChildMapperService,
    GeminiSummarizerService,
  ],
})
export class AiModule {}
