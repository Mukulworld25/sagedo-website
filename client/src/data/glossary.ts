export type GlossaryKey =
  | "RAG"
  | "LLM"
  | "AEO"
  | "GEO"
  | "CRM"
  | "Sovereign"
  | "zero-seat";

export interface GlossaryEntry {
  term: string;
  plainTitle: string;
  explanation: string;
}

export const GLOSSARY: Record<GlossaryKey, GlossaryEntry> = {
  RAG: {
    term: "RAG",
    plainTitle: "Answers grounded in your own business files",
    explanation:
      "Retrieval-Augmented Generation. Your AI assistant reads your actual price lists, catalogs, and policies before replying, instead of guessing.",
  },
  LLM: {
    term: "LLM",
    plainTitle: "AI language model",
    explanation:
      "Large Language Model. The AI text engine that understands customer questions and drafts clear, human-sounding replies.",
  },
  AEO: {
    term: "AEO",
    plainTitle: "Showing up as the direct answer",
    explanation:
      "Answer Engine Optimization. Formatting your pages and FAQs so Google answer boxes and voice search pick your business first.",
  },
  GEO: {
    term: "GEO",
    plainTitle: "Getting recommended by AI assistants",
    explanation:
      "Generative Engine Optimization. Helping AI assistants like ChatGPT, Gemini, and Perplexity verify and recommend your business when buyers ask.",
  },
  CRM: {
    term: "CRM",
    plainTitle: "All your customer inquiries in one place",
    explanation:
      "Customer Relationship Management software. One organized board showing every lead, WhatsApp chat, quote, and follow-up so nothing gets lost.",
  },
  Sovereign: {
    term: "Sovereign",
    plainTitle: "You own the system outright",
    explanation:
      "100% ownership of your website, CRM, database, and source code on your own account, with zero vendor lock-in or forced monthly licenses.",
  },
  "zero-seat": {
    term: "zero-seat",
    plainTitle: "No per-employee monthly fees",
    explanation:
      "Add 5, 25, or 100 team members to your dashboard without paying extra software rent for each person who logs in.",
  },
};

const LOOKUP: Record<string, GlossaryEntry> = Object.entries(GLOSSARY).reduce(
  (acc, [key, entry]) => {
    acc[key.toLowerCase()] = entry;
    return acc;
  },
  {} as Record<string, GlossaryEntry>
);

export function getGlossaryEntry(term: string): GlossaryEntry | undefined {
  return LOOKUP[term.trim().toLowerCase()];
}
