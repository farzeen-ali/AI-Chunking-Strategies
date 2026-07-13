import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

const MAX_INPUT_CHARS = 15000;

@Injectable()
export class GeminiSummarizerService {
  private readonly logger = new Logger(GeminiSummarizerService.name);
  private readonly client: GoogleGenAI | null;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.model = this.configService.get<string>('GEMINI_MODEL', 'gemini-2.5-flash');
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;

    if (!this.client) {
      this.logger.warn('GEMINI_API_KEY is not set — Gemini summaries will be skipped.');
    }
  }

  async summarize(cleanedMarkdown: string, documentTitle: string): Promise<string> {
    if (!this.client) {
      return 'Gemini summary unavailable: set GEMINI_API_KEY in your .env file to enable AI summarization.';
    }

    const truncated = cleanedMarkdown.slice(0, MAX_INPUT_CHARS);
    const prompt = [
      `You are summarizing a document titled "${documentTitle}" for a knowledge base.`,
      'Write:',
      '1. A one-paragraph TL;DR (2-3 sentences).',
      '2. 5-8 concise bullet points covering the key ideas.',
      'Use plain Markdown. Do not invent facts that are not in the text.',
      '',
      '--- DOCUMENT START ---',
      truncated,
      '--- DOCUMENT END ---',
    ].join('\n');

    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: prompt,
      });

      const text = response.text?.trim();
      return text || 'Gemini returned an empty summary for this document.';
    } catch (error) {
      this.logger.error(`Gemini summarization failed: ${(error as Error).message}`);
      return `Gemini summary could not be generated (${(error as Error).message}). The rest of the pipeline completed successfully.`;
    }
  }
}
