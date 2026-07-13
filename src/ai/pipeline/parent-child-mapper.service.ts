import { Injectable } from '@nestjs/common';
import { ParentChunk, RecursiveChunk } from '../interfaces/pipeline.interfaces';
import { generateId, countWords } from '../utils/text.utils';
import { sectionizeMarkdown } from './sectionizer.util';

/**
 * Builds the Parent-Child retrieval structure used by many RAG systems:
 * each heading section becomes a Parent (holding the full section markdown,
 * for rich context at generation time), and its recursive chunks become
 * Children (small, precise units for retrieval/search).
 */
@Injectable()
export class ParentChildMapperService {
  map(cleanedMarkdown: string, documentTitle: string, recursiveChunks: RecursiveChunk[]): ParentChunk[] {
    const sections = sectionizeMarkdown(cleanedMarkdown, documentTitle);

    return sections.map((section) => {
      const parentId = generateId('parent');
      const childChunks = recursiveChunks
        .filter((chunk) => chunk.sectionTitle === section.title)
        .map((chunk) => ({
          id: generateId('child'),
          parentId,
          content: chunk.content,
          wordCount: countWords(chunk.content),
        }));

      return {
        id: parentId,
        title: section.title,
        markdown: section.content,
        childChunks,
      };
    });
  }
}
