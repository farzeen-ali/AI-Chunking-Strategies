import { randomBytes } from 'crypto';

/** Short, dependency-free unique id — good enough for in-memory chunk references. */
export function generateId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString('hex')}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingTimeMinutes(wordCount: number): number {
  const WORDS_PER_MINUTE = 200;
  return Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
}

/** Naive sentence splitter — good enough for recursive/semantic chunking without an NLP dependency. */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const matches = normalized.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
  if (!matches) return [normalized];

  return matches.map((s) => s.trim()).filter(Boolean);
}

export function splitIntoParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'to', 'of', 'in', 'on', 'for', 'with', 'as', 'by', 'at', 'from', 'that',
  'this', 'these', 'those', 'it', 'its', 'into', 'than', 'then', 'so', 'such',
  'not', 'no', 'can', 'will', 'would', 'should', 'could', 'may', 'might', 'must',
  'we', 'you', 'they', 'he', 'she', 'i', 'their', 'our', 'your', 'his', 'her',
  'if', 'when', 'while', 'about', 'also', 'each', 'which', 'who', 'what', 'have',
  'has', 'had', 'do', 'does', 'did', 'there', 'here', 'more', 'most', 'some', 'any',
]);

function significantWords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return new Set(words);
}

/** Jaccard similarity over significant (non-stopword) tokens — used for rule-based semantic grouping. */
export function wordOverlapRatio(a: string, b: string): number {
  const setA = significantWords(a);
  const setB = significantWords(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function slugTitle(text: string, maxLength = 60): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
}

/** Very rough English-vs-other heuristic — avoids pulling in a language-detection dependency. */
export function detectLanguageHeuristic(text: string): string {
  const sample = text.slice(0, 2000).toLowerCase();
  const englishHits = ['the ', ' and ', ' of ', ' to ', ' is ', ' in '].filter((w) =>
    sample.includes(w),
  ).length;
  return englishHits >= 3 ? 'en' : 'unknown';
}
