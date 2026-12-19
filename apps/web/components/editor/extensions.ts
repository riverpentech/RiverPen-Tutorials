import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, Color, FontSize } from "@tiptap/extension-text-style";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import Image from "@tiptap/extension-image";
import { Callout } from "./callout-node";
import { MathBlock } from "./math-node";
import { CALLOUT_KINDS, type CalloutKind } from "@/lib/lesson-content";

export const TEXT_COLORS = [
  "#111827",
  "#2b7fff",
  "#15803d",
  "#9a6000",
  "#be123c",
  "#6d28d9",
];

export const HIGHLIGHT_COLORS = [
  "#fef3c7",
  "#dbeafe",
  "#dcfce7",
  "#fee2e2",
  "#ede9fe",
  "#f1f5f9",
];

export const FONT_SIZES = ["13px", "15px", "17px", "20px", "24px"];

export function buildLessonExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      link: {
        openOnClick: false,
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer" },
      },
      codeBlock: { defaultLanguage: "text" },
    }),
    TextStyle,
    Color,
    FontSize,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({
      allowBase64: false,
      HTMLAttributes: { class: "lesson-image" },
    }),
    Callout,
    MathBlock,
  ];
}

export { CALLOUT_KINDS };
export type { CalloutKind };
