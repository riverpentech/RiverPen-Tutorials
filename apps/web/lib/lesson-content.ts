/**
 * Shared model for lesson bodies.
 *
 * `Lesson.content` always stores a serialized Tiptap/ProseMirror document
 * (`{ "type": "doc", ... }`) — the backend sanitizer upgrades any plain-text
 * input to a document before persisting. The renderer additionally only
 * understands the node/mark types defined in the renderer itself, so
 * server-provided content can never inject markup or executable code.
 */

function textToDoc(text: string): Record<string, unknown> {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const blocks = (paragraphs.length ? paragraphs : [text]).map((chunk) => ({
    type: "paragraph",
    content: chunk
      ? chunk.split("\n").flatMap((line, index) =>
          index === 0
            ? [{ type: "text", text: line }]
            : [{ type: "hardBreak" }, { type: "text", text: line }],
        )
      : [],
  }));
  return { type: "doc", content: blocks };
}

const EMPTY_DOC: Record<string, unknown> = { type: "doc", content: [] };

/** Returns the lesson document, upgrading legacy plain text when needed. */
export function lessonContentToDoc(
  content: string | null | undefined,
): Record<string, unknown> | null {
  if (!content) return null;
  const trimmed = content.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{") && trimmed.includes('"type"')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        (parsed as { type?: unknown }).type === "doc"
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // fall through to plain text
    }
  }
  return textToDoc(content);
}

/** Document used when an instructor has not written content yet. */
export function emptyLessonDoc(): Record<string, unknown> {
  return EMPTY_DOC;
}

export type CalloutKind =
  | "info"
  | "important"
  | "warning"
  | "tip"
  | "definition"
  | "example"
  | "exercise"
  | "takeaway"
  | "objectives"
  | "summary";

export const CALLOUT_KINDS: Record<
  CalloutKind,
  { label: string; description: string }
> = {
  info: { label: "Information", description: "Neutral context or background." },
  important: { label: "Important", description: "Something learners must not miss." },
  warning: { label: "Warning", description: "Common mistakes or pitfalls." },
  tip: { label: "Learning tip", description: "Advice that makes learning easier." },
  definition: { label: "Definition", description: "A key term and its meaning." },
  example: { label: "Worked example", description: "A step-by-step demonstration." },
  exercise: { label: "Exercise", description: "Practice for the learner." },
  takeaway: { label: "Key takeaway", description: "The main point to remember." },
  objectives: { label: "Learning objectives", description: "What this lesson covers." },
  summary: { label: "Summary", description: "Recap of the lesson." },
};

export function isCalloutKind(value: unknown): value is CalloutKind {
  return typeof value === "string" && value in CALLOUT_KINDS;
}

const SAFE_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)|hsla?\(\s*[\d.]+(deg)?\s*,\s*[\d.]+%\s*,\s*[\d.]+%(\s*,\s*[\d.]+%?\s*)?\))$/;

/** Returns a CSS color only when it matches a strict safe pattern. */
export function safeCssColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > 64 || !SAFE_COLOR.test(trimmed)) return null;
  return trimmed;
}

const SAFE_FONT_SIZE = /^(1[0-9]|2[0-9]|3[0-2])(px|rem)$/;

/** Returns a font-size only for a small, sane range. */
export function safeFontSize(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!SAFE_FONT_SIZE.test(trimmed)) return null;
  return trimmed;
}

export function safeLinkHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2_000) return null;
  return /^(https?:\/\/|mailto:|\/)/i.test(trimmed) ? trimmed : null;
}
