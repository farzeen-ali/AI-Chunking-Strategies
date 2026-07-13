import { Injectable } from '@nestjs/common';
import { SemanticChunk } from '../interfaces/pipeline.interfaces';
import { countWords, generateId, splitIntoParagraphs, wordOverlapRatio } from '../utils/text.utils';
import { sectionizeMarkdown } from './sectionizer.util';
import { CHUNKING_CONFIG } from './chunking.config';

/**
 * Rule-based semantic chunking (no embeddings/model calls):
 * consecutive paragraphs within the same heading section are merged into one
 * chunk as long as (a) they share enough vocabulary (Jaccard word overlap)
 * with the paragraph before them, and (b) the merged size stays under the
 * semantic max size. A topic shift (low overlap) or a new heading starts a
 * fresh semantic chunk.
 */
@Injectable()
export class SemanticChunkerService {
  chunk(cleanedMarkdown: string, documentTitle: string): SemanticChunk[] {
    const { maxChunkChars, similarityThreshold } = CHUNKING_CONFIG.semantic;
    const sections = sectionizeMarkdown(cleanedMarkdown, documentTitle);

    const chunks: SemanticChunk[] = [];
    let order = 0;

    for (const section of sections) {
      const bodyText = section.content.replace(/^#{1,4}\s+.+$/gm, '').trim();
      const paragraphs = splitIntoParagraphs(bodyText);
      if (paragraphs.length === 0) continue;

      let group: string[] = [paragraphs[0]];

      const flushGroup = () => {
        if (group.length === 0) return;
        const content = group.join('\n\n');
        chunks.push({
          id: generateId('schunk'),
          order: order++,
          sectionTitle: section.title,
          content,
          paragraphCount: group.length,
          charCount: content.length,
          wordCount: countWords(content),
        });
        group = [];
      };

      for (let i = 1; i < paragraphs.length; i++) {
        const paragraph = paragraphs[i];
        const previous = group[group.length - 1];
        const overlap = wordOverlapRatio(previous, paragraph);
        const combinedSize = group.reduce((sum, p) => sum + p.length, 0) + paragraph.length;

        if (overlap >= similarityThreshold && combinedSize <= maxChunkChars) {
          group.push(paragraph);
        } else {
          flushGroup();
          group = [paragraph];
        }
      }
      flushGroup();
    }

    return chunks;
  }
}
