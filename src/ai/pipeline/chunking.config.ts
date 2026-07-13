/**
 * Tunable constants for the chunking stages.
 * Adjust these when experimenting with different RAG strategies in future videos.
 */
export const CHUNKING_CONFIG = {
  recursive: {
    maxChunkChars: 800,
    overlapChars: 100,
  },
  semantic: {
    maxChunkChars: 1500,
    // Minimum Jaccard word-overlap between consecutive paragraphs to merge them
    // into the same semantic group (rule-based stand-in for embedding similarity).
    similarityThreshold: 0.12,
  },
};
