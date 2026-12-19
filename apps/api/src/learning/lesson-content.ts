import { BadRequestException } from '@nestjs/common';

/**
 * Lesson body storage format.
 *
 * `Lesson.content` is a plain text column. Rich educational content is stored
 * as a serialized, schema-validated Tiptap/ProseMirror document. Legacy plain
 * text lessons keep working unchanged. Anything that is not a recognised
 * document is stored verbatim so older content is never destroyed.
 */

const MAX_CONTENT_LENGTH = 400_000;
const MAX_DEPTH = 14;
const MAX_NODES = 6_000;

const ALLOWED_NODES = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'hardBreak',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
  'image',
  'callout',
  'mathBlock',
]);

const ALLOWED_MARKS = new Set([
  'bold',
  'italic',
  'strike',
  'code',
  'underline',
  'highlight',
  'link',
  'textStyle',
]);

const ALLOWED_NODE_ATTRS: Record<string, Set<string>> = {
  heading: new Set(['level']),
  codeBlock: new Set(['language']),
  image: new Set(['src', 'alt', 'title']),
  callout: new Set(['kind', 'title']),
  mathBlock: new Set(['latex']),
};

const ALLOWED_MARK_ATTRS: Record<string, Set<string>> = {
  link: new Set(['href', 'target', 'rel']),
  highlight: new Set(['color']),
  textStyle: new Set(['color', 'fontSize']),
};

const SAFE_LINK = /^(https?:\/\/|mailto:|\/)/i;
const SAFE_IMAGE = /^(https?:\/\/|\/)/i;
const MAX_LATEX_LENGTH = 4_000;
const MAX_ATTR_LENGTH = 2_000;

function clampString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function sanitizeAttrs(
  nodeType: string,
  attrs: unknown,
  allowed: Set<string> | undefined,
): Record<string, unknown> | undefined {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) {
    return undefined;
  }
  const allowedKeys = allowed ?? new Set<string>();
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs as Record<string, unknown>)) {
    if (!allowedKeys.has(key)) continue;
    if (typeof value === 'string') {
      const clamped = clampString(value, MAX_ATTR_LENGTH);
      if (clamped !== null) clean[key] = clamped;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = value;
    } else if (typeof value === 'boolean') {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length ? clean : undefined;
}

function sanitizeMarks(marks: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(marks)) return undefined;
  const clean: Array<Record<string, unknown>> = [];
  for (const mark of marks) {
    if (!mark || typeof mark !== 'object') continue;
    const type = (mark as { type?: unknown }).type;
    if (typeof type !== 'string' || !ALLOWED_MARKS.has(type)) continue;
    const entry: Record<string, unknown> = { type };
    const attrs = sanitizeAttrs(type, (mark as { attrs?: unknown }).attrs, ALLOWED_MARK_ATTRS[type]);
    if (attrs) {
      if (type === 'link') {
        const href = typeof attrs.href === 'string' ? attrs.href : '';
        if (!SAFE_LINK.test(href)) continue;
        entry.attrs = { href, ...(attrs.target ? { target: '_blank' } : {}), rel: 'noopener noreferrer' };
      } else {
        entry.attrs = attrs;
      }
    }
    clean.push(entry);
  }
  return clean.length ? clean : undefined;
}

function sanitizeNode(
  node: unknown,
  depth: number,
  budget: { count: number },
): Record<string, unknown> | null {
  if (depth > MAX_DEPTH || budget.count >= MAX_NODES) return null;
  if (!node || typeof node !== 'object' || Array.isArray(node)) return null;
  const raw = node as Record<string, unknown>;
  const type = raw.type;
  if (typeof type !== 'string' || !ALLOWED_NODES.has(type)) return null;
  budget.count += 1;

  const clean: Record<string, unknown> = { type };
  const attrs = sanitizeAttrs(type, raw.attrs, ALLOWED_NODE_ATTRS[type]);

  if (type === 'heading') {
    const level = typeof attrs?.level === 'number' ? Math.min(6, Math.max(1, Math.round(attrs.level))) : 2;
    clean.attrs = { level };
  } else if (type === 'codeBlock') {
    clean.attrs = { language: typeof attrs?.language === 'string' ? attrs.language.slice(0, 40) : 'text' };
  } else if (type === 'image') {
    const src = typeof attrs?.src === 'string' ? attrs.src : '';
    if (!SAFE_IMAGE.test(src)) return null;
    clean.attrs = {
      src,
      alt: clampString(attrs?.alt, 300) ?? '',
      ...(clampString(attrs?.title, 300) ? { title: clampString(attrs?.title, 300) } : {}),
    };
  } else if (type === 'callout') {
    const kinds = new Set([
      'info',
      'important',
      'warning',
      'tip',
      'definition',
      'example',
      'exercise',
      'takeaway',
      'objectives',
      'summary',
    ]);
    const kind = typeof attrs?.kind === 'string' && kinds.has(attrs.kind) ? attrs.kind : 'info';
    clean.attrs = {
      kind,
      title: clampString(attrs?.title, 200) ?? '',
    };
  } else if (type === 'mathBlock') {
    const latex = clampString(attrs?.latex, MAX_LATEX_LENGTH);
    if (!latex) return null;
    clean.attrs = { latex };
  } else if (attrs) {
    clean.attrs = attrs;
  }

  if (type === 'text') {
    const text = typeof raw.text === 'string' ? raw.text : '';
    if (!text) return null;
    const marks = sanitizeMarks(raw.marks);
    if (marks) clean.marks = marks;
    clean.text = text;
    return clean;
  }

  if (type === 'horizontalRule' || type === 'hardBreak') {
    return clean;
  }

  // Atom nodes carry everything in their attributes.
  if (type === 'image' || type === 'mathBlock') {
    return clean;
  }

  const children = Array.isArray(raw.content)
    ? raw.content
        .map((child) => sanitizeNode(child, depth + 1, budget))
        .filter((child): child is Record<string, unknown> => child !== null)
    : [];

  if (type === 'doc') {
    clean.content = children;
    return clean;
  }
  if (!children.length && type !== 'paragraph' && type !== 'heading') {
    return null;
  }
  clean.content = children;
  return clean;
}

function looksLikeJson(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.startsWith('{') || trimmed.startsWith('[');
}

/** Converts legacy/plain text into a minimal ProseMirror document. */
function textToDocument(text: string): Record<string, unknown> {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const blocks = (paragraphs.length ? paragraphs : [text]).map((chunk) => ({
    type: 'paragraph',
    content: chunk
      ? chunk.split('\n').flatMap((line, index) =>
          index === 0
            ? [{ type: 'text', text: line }]
            : [{ type: 'hardBreak' }, { type: 'text', text: line }],
        )
      : [],
  }));
  return { type: 'doc', content: blocks };
}

/**
 * Normalizes lesson content for storage. Every stored value is a sanitized
 * JSON document — plain text input is upgraded to a document automatically.
 */
export function normalizeLessonContent(
  content: string | null | undefined,
): string | null {
  if (content === null || content === undefined) return null;
  const raw = content.trim();
  if (!raw) return null;
  if (raw.length > MAX_CONTENT_LENGTH) {
    throw new BadRequestException('Lesson content is too large.');
  }

  if (!looksLikeJson(raw)) {
    return JSON.stringify(textToDocument(raw));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestException('Lesson content is not valid JSON.');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    (parsed as { type?: unknown }).type !== 'doc'
  ) {
    throw new BadRequestException(
      'Lesson content must be a rich-text document.',
    );
  }

  const budget = { count: 0 };
  const doc = sanitizeNode(parsed, 0, budget);
  if (!doc || doc.type !== 'doc') {
    throw new BadRequestException('Lesson content document is invalid.');
  }
  return JSON.stringify(doc);
}
