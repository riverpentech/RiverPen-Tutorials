"use client";

import { useEffect, useMemo, useRef } from "react";
import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Italic,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { toast } from "@/lib/notifications";
import { emptyLessonDoc, lessonContentToDoc } from "@/lib/lesson-content";
import { buildLessonExtensions, CALLOUT_KINDS, FONT_SIZES, HIGHLIGHT_COLORS, TEXT_COLORS } from "./extensions";
import { cn } from "@/lib/utils";

function initialContentToJson(content?: string | null): Record<string, unknown> {
  return lessonContentToDoc(content) ?? emptyLessonDoc();
}

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors",
        "hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40",
        active && "bg-primary/10 text-primary",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />;
}

function promptUrl(label: string): string | null {
  const value = window.prompt(`${label} (https://…)`);
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    toast.error("Enter a valid http(s) URL.");
    return null;
  }
  return trimmed;
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: (ctx) => {
      const e = ctx.editor;
      return {
        undo: e.can().undo(),
        redo: e.can().redo(),
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        code: e.isActive("code"),
        heading: e.isActive("heading", { level: 2 })
          ? 2
          : e.isActive("heading", { level: 3 })
            ? 3
            : e.isActive("heading", { level: 4 })
              ? 4
              : 0,
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        quote: e.isActive("blockquote"),
        codeBlock: e.isActive("codeBlock"),
        alignLeft: e.isActive({ textAlign: "left" }),
        alignCenter: e.isActive({ textAlign: "center" }),
        alignRight: e.isActive({ textAlign: "right" }),
        link: e.isActive("link"),
        table: e.isActive("table"),
      };
    },
    equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });

  const insertBlock = (value: string) => {
    if (!value) return;
    if (value === "__math__") {
      editor.chain().focus().insertContent({ type: "mathBlock", attrs: { latex: "" } }).run();
      return;
    }
    editor
      .chain()
      .focus()
      .insertContent({
        type: "callout",
        attrs: { kind: value, title: "" },
        content: [{ type: "paragraph" }],
      })
      .run();
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border/70 bg-muted/30 px-2 py-1.5" role="toolbar" aria-label="Formatting">
      <ToolbarButton onClick={() => editor.chain().focus().undo().run()} disabled={!state.undo} title="Undo">
        <Undo2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().redo().run()} disabled={!state.redo} title="Redo">
        <Redo2 className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <select
        value={state.heading || "p"}
        onChange={(event) => {
          const value = event.target.value;
          const chain = editor.chain().focus();
          if (value === "p") chain.setParagraph().run();
          else chain.setHeading({ level: Number(value) as 2 | 3 | 4 }).run();
        }}
        className="h-8 rounded-md border border-border bg-background px-1.5 text-xs font-medium text-foreground"
        aria-label="Text style"
      >
        <option value="p">Paragraph</option>
        <option value="2">Heading</option>
        <option value="3">Subheading</option>
        <option value="4">Small heading</option>
      </select>
      <Divider />

      <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={state.bold} title="Bold">
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={state.italic} title="Italic">
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} active={state.underline} title="Underline">
        <UnderlineIcon className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleStrike().run()} active={state.strike} title="Strikethrough">
        <Strikethrough className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleCode().run()} active={state.code} title="Inline code">
        <Code className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("left").run()} active={state.alignLeft} title="Align left">
        <AlignLeft className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("center").run()} active={state.alignCenter} title="Align center">
        <AlignCenter className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign("right").run()} active={state.alignRight} title="Align right">
        <AlignRight className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={state.bullet} title="Bulleted list">
        <List className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={state.ordered} title="Numbered list">
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={state.quote} title="Quote">
        <Quote className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleCodeBlock().run()} active={state.codeBlock} title="Code block">
        <Code className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <ToolbarButton
        onClick={() => {
          const previous = editor.getAttributes("link").href as string | undefined;
          const url = promptUrl("Link URL");
          if (url === null) return;
          if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
          else if (previous) editor.chain().focus().extendMarkRange("link").unsetLink().run();
        }}
        active={state.link}
        title="Link"
      >
        <Link2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => {
          const url = promptUrl("Image URL");
          if (url) editor.chain().focus().setImage({ src: url }).run();
        }}
        title="Image"
      >
        <ImageIcon className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} active={state.table} title="Table">
        <TableIcon className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <select
        value=""
        onChange={(event) => {
          insertBlock(event.target.value);
          event.target.value = "";
        }}
        className="h-8 max-w-[150px] rounded-md border border-border bg-background px-1.5 text-xs font-medium text-foreground"
        aria-label="Insert educational block"
        title="Insert educational block"
      >
        <option value="" disabled>
          Insert block…
        </option>
        {Object.entries(CALLOUT_KINDS).map(([value, meta]) => (
          <option key={value} value={value}>
            {meta.label}
          </option>
        ))}
        <option value="__math__">Equation (LaTeX)</option>
      </select>
      <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divider">
        <Minus className="h-4 w-4" />
      </ToolbarButton>
      <Divider />

      <select
        value=""
        onChange={(event) => {
          const value = event.target.value;
          if (value === "default") editor.chain().focus().unsetColor().run();
          else if (value) editor.chain().focus().setColor(value).run();
          event.target.value = "";
        }}
        className="h-8 rounded-md border border-border bg-background px-1.5 text-xs font-medium text-foreground"
        aria-label="Text color"
        title="Text color"
      >
        <option value="" disabled>
          <Palette className="mr-1 inline h-3 w-3" />
          Color
        </option>
        <option value="default">Default</option>
        {TEXT_COLORS.map((color) => (
          <option key={color.value} value={color.value}>
            {color.name}
          </option>
        ))}
      </select>
      <select
        value=""
        onChange={(event) => {
          const value = event.target.value;
          if (value === "default") editor.chain().focus().unsetHighlight().run();
          else if (value) editor.chain().focus().setHighlight({ color: value }).run();
          event.target.value = "";
        }}
        className="h-8 rounded-md border border-border bg-background px-1.5 text-xs font-medium text-foreground"
        aria-label="Highlight color"
        title="Highlight"
      >
        <option value="" disabled>
          Highlight
        </option>
        <option value="default">None</option>
        {HIGHLIGHT_COLORS.map((color) => (
          <option key={color.value} value={color.value}>
            {color.name}
          </option>
        ))}
      </select>
      <select
        value=""
        onChange={(event) => {
          const value = event.target.value;
          if (value === "default") editor.chain().focus().unsetFontSize().run();
          else if (value) editor.chain().focus().setFontSize(value).run();
          event.target.value = "";
        }}
        className="h-8 rounded-md border border-border bg-background px-1.5 text-xs font-medium text-foreground"
        aria-label="Font size"
        title="Font size"
      >
        <option value="" disabled>
          Size
        </option>
        <option value="default">Default</option>
        {FONT_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function EducationalEditor({
  content,
  onChange,
  minHeight = "420px",
}: {
  content?: string | null;
  onChange?: (json: string) => void;
  minHeight?: string;
}) {
  const initialJson = useMemo(() => initialContentToJson(content), [content]);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: buildLessonExtensions(),
    content: initialJson,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "lesson-editor-content px-5 py-4 text-[15px] leading-relaxed outline-none",
        "aria-label": "Lesson content editor",
      },
    },
    onUpdate: ({ editor: e }) => {
      onChangeRef.current?.(JSON.stringify(e.getJSON()));
    },
  });

  // Emit the initial document once so parents always hold structured JSON.
  const emittedInitial = useRef(false);
  useEffect(() => {
    if (editor && !emittedInitial.current) {
      emittedInitial.current = true;
      onChangeRef.current?.(JSON.stringify(editor.getJSON()));
    }
  }, [editor]);

  if (!editor) {
    return <div className="rounded-xl border border-border/70" style={{ minHeight }} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-background">
      <Toolbar editor={editor} />
      <div style={{ minHeight }} className="overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
