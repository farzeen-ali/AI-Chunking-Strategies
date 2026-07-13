import { Injectable } from '@nestjs/common';
import { RecursiveChunk } from '../interfaces/pipeline.interfaces';
import { countWords, generateId, splitIntoParagraphs, splitIntoSentences } from '../utils/text.utils';
import { sectionizeMarkdown } from './sectionizer.util';
import { CHUNKING_CONFIG } from './chunking.config';

/**
 * Recursive character-style chunking (LangChain's RecursiveCharacterTextSplitter
 * pattern, reimplemented without the dependency):
 *
 *   1. Split by heading sections
 *   2. Within a section, split by paragraphs
 *   3. Within a paragraph, split by sentences
 *   4. Within a sentence, hard-split by character count
 *
 * Each level is only used when the level above it produces a piece that is
 * still larger than the configured max chunk size.
 */
@Injectable()
export class RecursiveChunkerService {
  chunk(cleanedMarkdown: string, documentTitle: string): RecursiveChunk[] {
    const { maxChunkChars, overlapChars } = CHUNKING_CONFIG.recursive;
    const sections = sectionizeMarkdown(cleanedMarkdown, documentTitle);

    const chunks: RecursiveChunk[] = [];
    let order = 0;

    for (const section of sections) {
      const bodyText = section.content.replace(/^#{1,4}\s+.+$/gm, '').trim();
      if (!bodyText) continue;

      const pieces = this.splitSection(bodyText, maxChunkChars, overlapChars);

      for (const piece of pieces) {
        chunks.push({
          id: generateId('rchunk'),
          order: order++,
          sectionTitle: section.title,
          content: piece.content,
          charCount: piece.content.length,
          wordCount: countWords(piece.content),
          splitMethod: piece.splitMethod,
        });
      }
    }

    return chunks;
  }

  private splitSection(
    text: string,
    maxChunkChars: number,
    overlapChars: number,
  ): { content: string; splitMethod: RecursiveChunk['splitMethod'] }[] {
    if (text.length <= maxChunkChars) {
      return [{ content: text, splitMethod: 'heading' }];
    }

    const paragraphs = splitIntoParagraphs(text);
    return this.packUnits(paragraphs, maxChunkChars, overlapChars, 'paragraph');
  }

  /**
   * Greedily packs text units (paragraphs or sentences) into chunks up to
   * maxChunkChars, carrying a small overlap forward for retrieval continuity.
   * Oversized individual units are recursively broken down one level further.
   */
  private packUnits(
    units: string[],
    maxChunkChars: number,
    overlapChars: number,
    method: RecursiveChunk['splitMethod'],
  ): { content: string; splitMethod: RecursiveChunk['splitMethod'] }[] {
    const results: { content: string; splitMethod: RecursiveChunk['splitMethod'] }[] = [];
    let buffer = '';

    const flush = () => {
      const trimmed = buffer.trim();
      if (trimmed) results.push({ content: trimmed, splitMethod: method });
      buffer = '';
    };

    for (const unit of units) {
      if (unit.length > maxChunkChars) {
        flush();
        const nextLevel =
          method === 'paragraph'
            ? this.packUnits(splitIntoSentences(unit), maxChunkChars, overlapChars, 'sentence')
            : this.hardSplit(unit, maxChunkChars);
        results.push(...nextLevel);
        continue;
      }

      const candidate = buffer ? `${buffer} ${unit}` : unit;
      if (candidate.length > maxChunkChars) {
        flush();
        const overlapSeed = this.takeOverlap(results, overlapChars);
        buffer = overlapSeed ? `${overlapSeed} ${unit}` : unit;
      } else {
        buffer = candidate;
      }
    }
    flush();

    return results;
  }

  private hardSplit(
    text: string,
    maxChunkChars: number,
  ): { content: string; splitMethod: RecursiveChunk['splitMethod'] }[] {
    const pieces: { content: string; splitMethod: RecursiveChunk['splitMethod'] }[] = [];
    for (let i = 0; i < text.length; i += maxChunkChars) {
      pieces.push({ content: text.slice(i, i + maxChunkChars).trim(), splitMethod: 'hard-split' });
    }
    return pieces.filter((p) => p.content);
  }

  private takeOverlap(
    results: { content: string; splitMethod: RecursiveChunk['splitMethod'] }[],
    overlapChars: number,
  ): string {
    const last = results[results.length - 1];
    if (!last) return '';
    return last.content.slice(-overlapChars).trim();
  }
}
