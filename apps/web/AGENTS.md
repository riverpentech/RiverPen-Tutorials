<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Educational lesson content

`Lesson.content` (API) stores either legacy plain text or a serialized
Tiptap/ProseMirror JSON document (`{ "type": "doc", ... }`). The NestJS API
sanitizes documents against a node/mark allowlist before persisting
(`apps/api/src/learning/lesson-content.ts`); never bypass it with raw HTML.

- Editor: `components/editor/EducationalEditor.tsx` (+ `extensions.ts`,
  `callout-node.tsx`, `math-node.tsx`). Custom `callout` and `mathBlock`
  nodes power the educational blocks and LaTeX equations.
- Renderer: `components/learning/EducationalRenderer.tsx` (+ `CalloutBlock`,
  `MathBlock`, `CodeBlockView`). It only understands the whitelisted node
  types — do not render lesson content via `dangerouslySetInnerHTML`.
- Shared helpers/types: `lib/lesson-content.ts` (`parseLessonContent`,
  `CALLOUT_KINDS`, safe CSS color/link/font-size validators).
- `components/LessonBody.tsx` dispatches by lesson type; rich text types are
  `text`, `code`, `quiz`, `assignment`, `interactive`. Media types keep using
  `mediaUrl`/`externalUrl`.
