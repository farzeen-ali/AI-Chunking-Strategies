import { Injectable } from '@nestjs/common';

export interface MarkdownConversionResult {
  markdown: string;
  headingCount: number;
}

const NUMBERED_HEADING = /^(\d+(?:\.\d+){0,3})[.)]?\s+(\S.*)$/;
const CHAPTER_HEADING = /^(chapter|section|part)\s+\d+[:.\s-]*(.*)$/i;

/**
 * Converts raw PDF-extracted text (which has lost all font/layout information)
 * into structured Markdown using line-shape heuristics: numbering patterns,
 * ALL-CAPS / Title Case short lines are treated as headings; everything else
 * is re-flowed into paragraphs.
 */
@Injectable()
export class MarkdownConverterService {
  convert(rawText: string): MarkdownConversionResult {
    const lines = rawText.replace(/\r\n/g, '\n').split('\n');

    const blocks: string[] = [];
    let paragraphBuffer: string[] = [];
    let headingCount = 0;

    const flushParagraph = () => {
      if (paragraphBuffer.length === 0) return;
      const merged = this.mergeLines(paragraphBuffer);
      if (merged) blocks.push(merged);
      paragraphBuffer = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (!line) {
        flushParagraph();
        continue;
      }

      const heading = this.detectHeading(line, lines[i + 1]?.trim());
      if (heading) {
        flushParagraph();
        blocks.push(`${'#'.repeat(heading.level)} ${heading.text}`);
        headingCount++;
        continue;
      }

      paragraphBuffer.push(line);
    }
    flushParagraph();

    return {
      markdown: blocks.join('\n\n').trim(),
      headingCount,
    };
  }

  private detectHeading(line: string, nextLine?: string): { level: number; text: string } | null {
    const chapterMatch = line.match(CHAPTER_HEADING);
    if (chapterMatch) {
      return { level: 1, text: line.replace(/[:.\s-]+$/, '') };
    }

    const numberedMatch = line.match(NUMBERED_HEADING);
    if (numberedMatch && line.length <= 90) {
      const depth = numberedMatch[1].split('.').length;
      const level = Math.min(depth + 1, 4);
      return { level, text: line };
    }

    if (line.length > 80 || line.length < 3) return null;
    if (/[.;,]$/.test(line)) return null;

    const words = line.split(/\s+/);
    const isAllCaps = /[A-Z]/.test(line) && line === line.toUpperCase() && words.length <= 12;
    const titleCaseWords = words.filter((w) => /^[A-Z][a-z0-9]*$/.test(w)).length;
    const isTitleCase = words.length <= 10 && titleCaseWords / words.length >= 0.7;

    // Require a following blank/short line so we don't classify an emphatic
    // one-line sentence in the body text as a heading.
    const nextLooksLikeBody = nextLine === undefined || nextLine === '' || nextLine.length > 0;

    if ((isAllCaps || isTitleCase) && nextLooksLikeBody) {
      const level = isAllCaps ? 1 : 2;
      const text = isAllCaps ? this.toTitleCase(line) : line;
      return { level, text };
    }

    return null;
  }

  private mergeLines(lines: string[]): string {
    let merged = '';
    for (const line of lines) {
      if (merged.endsWith('-') && /^[a-z]/.test(line)) {
        // Rejoin words hyphenated across a line break, e.g. "exam-" + "ple" -> "example"
        merged = merged.slice(0, -1) + line;
      } else if (merged) {
        merged += ` ${line}`;
      } else {
        merged = line;
      }
    }
    return merged.trim();
  }

  private toTitleCase(text: string): string {
    return text
      .toLowerCase()
      .split(' ')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
  }
}
