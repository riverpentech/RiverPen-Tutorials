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
  { name: "Ink", value: "#111827" },
  { name: "Blue", value: "#2b7fff" },
  { name: "Green", value: "#15803d" },
  { name: "Amber", value: "#9a6000" },
  { name: "Red", value: "#be123c" },
  { name: "Purple", value: "#6d28d9" },
];

export const HIGHLIGHT_COLORS = [
  { name: "Amber", value: "#fef3c7" },
  { name: "Blue", value: "#dbeafe" },
  { name: "Green", value: "#dcfce7" },
  { name: "Red", value: "#fee2e2" },
  { name: "Purple", value: "#ede9fe" },
  { name: "Gray", value: "#f1f5f9" },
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
