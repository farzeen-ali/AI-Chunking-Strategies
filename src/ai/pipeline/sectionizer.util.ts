import { MarkdownSection } from '../interfaces/pipeline.interfaces';

const HEADING_LINE = /^(#{1,4})\s+(.+)$/;

/**
 * Splits cleaned Markdown into sections at every heading line.
 * Shared by the recursive chunker and the parent-child mapper so both
 * agree on what a "section" (a future Parent) is.
 */
export function sectionizeMarkdown(markdown: string, fallbackTitle: string): MarkdownSection[] {
  const lines = markdown.split('\n');
  const sections: MarkdownSection[] = [];

  let currentTitle = fallbackTitle;
  let currentLevel = 1;
  let buffer: string[] = [];

  const flush = () => {
    const content = buffer.join('\n').trim();
    if (content) {
      sections.push({ title: currentTitle, level: currentLevel, content });
    }
    buffer = [];
  };

  for (const line of lines) {
    const match = line.match(HEADING_LINE);
    if (match) {
      flush();
      currentLevel = match[1].length;
      currentTitle = match[2].trim();
      continue;
    }
    buffer.push(line);
  }
  flush();

  if (sections.length === 0) {
    return [{ title: fallbackTitle, level: 1, content: markdown.trim() }];
  }

  return sections;
}
