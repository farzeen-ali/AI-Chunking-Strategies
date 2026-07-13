/**
 * Shared types for every stage of the ingestion pipeline.
 * Keeping these in one place makes it easy to extend the pipeline
 * with new stages (e.g. embeddings, vector storage) in future videos.
 */

export interface DocumentMetadata {
  fileName: string;
  fileSizeKB: number;
  pageCount: number;
  wordCount: number;
  charCount: number;
  estimatedReadingTimeMinutes: number;
  headingCount: number;
  language: string;
  title: string;
  createdAt: string;
}

export type ProcessingStageKey =
  | 'upload'
  | 'parsing'
  | 'markdown'
  | 'metadata'
  | 'cleaning'
  | 'recursiveChunking'
  | 'semanticChunking'
  | 'parentChild'
  | 'geminiSummary'
  | 'completed';

export interface ProcessingStep {
  key: ProcessingStageKey;
  label: string;
  status: 'completed' | 'failed';
  message: string;
  durationMs: number;
}

export interface RecursiveChunk {
  id: string;
  order: number;
  sectionTitle: string;
  content: string;
  charCount: number;
  wordCount: number;
  splitMethod: 'heading' | 'paragraph' | 'sentence' | 'hard-split';
}

export interface SemanticChunk {
  id: string;
  order: number;
  sectionTitle: string;
  content: string;
  paragraphCount: number;
  charCount: number;
  wordCount: number;
}

export interface ChildChunk {
  id: string;
  parentId: string;
  content: string;
  wordCount: number;
}

export interface ParentChunk {
  id: string;
  title: string;
  markdown: string;
  childChunks: ChildChunk[];
}

export interface ChunkStatistics {
  recursiveChunkCount: number;
  semanticChunkCount: number;
  parentCount: number;
  childCount: number;
  avgRecursiveChunkChars: number;
  avgSemanticChunkChars: number;
  avgChildrenPerParent: number;
}

export interface MarkdownSection {
  title: string;
  level: number;
  content: string;
}

export interface IngestionResult {
  fileName: string;
  rawText: string;
  markdown: string;
  cleanedMarkdown: string;
  metadata: DocumentMetadata;
  recursiveChunks: RecursiveChunk[];
  semanticChunks: SemanticChunk[];
  parentChildTree: ParentChunk[];
  summary: string;
  stats: ChunkStatistics;
  processingLog: ProcessingStep[];
}
