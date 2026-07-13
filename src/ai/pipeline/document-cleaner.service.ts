import { Injectable } from '@nestjs/common';

const PAGE_NUMBER_LINE = /^(page\s+)?\d{1,4}(\s+of\s+\d{1,4})?$/i;
const BARE_DASH_NUMBER = /^-?\s*\d{1,4}\s*-?$/;
const BULLET_CHARS = /^[•●▪‣◦]\s*/;
const CONTROL_CHARS = new RegExp(
  '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) +
  String.fromCharCode(11) + String.fromCharCode(12) +
  String.fromCharCode(14) + '-' + String.fromCharCode(31) +
  String.fromCharCode(127) + ']',
  'g',
);

/**
 * Cleans converted Markdown before it is chunked:
 * - strips control characters and stray whitespace
 * - drops repeated headers/footers and standalone page-number lines
 * - normalizes bullet characters to "-"
 * - collapses excess blank lines
 */
@Injectable()
export class DocumentCleanerService {
  clean(markdown: string): string {
    const blocks = markdown
      .replace(/\r\n/g, '\n')
      .replace(CONTROL_CHARS, '')
      .split(/\n{2,}/)
      .map((block) => this.cleanBlock(block))
      .filter(Boolean);

    const deduped = this.dropRepeatedNoiseBlocks(blocks);

    return deduped.join('\n\n').trim();
  }

  private cleanBlock(block: string): string {
    const lines = block
      .split('\n')
      .map((line) => line.trim().replace(/\s{2,}/g, ' '))
      .map((line) => line.replace(BULLET_CHARS, '- '))
      .filter((line) => line && !PAGE_NUMBER_LINE.test(line) && !BARE_DASH_NUMBER.test(line));

    return lines.join('\n').trim();
  }

  /**
   * Repeated headers/footers show up as the same short block appearing many
   * times across a long document. Keep the first occurrence, drop the rest.
   */
  private dropRepeatedNoiseBlocks(blocks: string[]): string[] {
    const counts = new Map<string, number>();
    for (const block of blocks) {
      if (block.length <= 60 && !block.startsWith('#')) {
        counts.set(block, (counts.get(block) || 0) + 1);
      }
    }

    const seenNoise = new Set<string>();
    return blocks.filter((block) => {
      const isNoise = block.length <= 60 && !block.startsWith('#') && (counts.get(block) || 0) >= 3;
      if (!isNoise) return true;
      if (seenNoise.has(block)) return false;
      seenNoise.add(block);
      return true;
    });
  }
}
