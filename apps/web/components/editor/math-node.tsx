"use client";

import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import katex from "katex";
import "katex/dist/katex.min.css";
import { Trash2 } from "lucide-react";

function MathView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const latex = typeof node.attrs.latex === "string" ? node.attrs.latex : "";
  const [draft, setDraft] = useState(latex);
  const [syncedLatex, setSyncedLatex] = useState(latex);
  const previewRef = useRef<HTMLSpanElement>(null);

  // Resync the draft only when the committed attribute changes externally.
  if (latex !== syncedLatex) {
    setSyncedLatex(latex);
    setDraft(latex);
  }

  useEffect(() => {
    if (!previewRef.current) return;
    try {
      katex.render(draft, previewRef.current, {
        displayMode: true,
        throwOnError: false,
        strict: "ignore",
      });
    } catch {
      // keep previous render
    }
  }, [draft]);

  const commit = () => {
    if (draft !== latex) updateAttributes({ latex: draft });
  };

  return (
    <NodeViewWrapper
      className="math-node my-4 rounded-xl border border-border/70 bg-muted/30 px-4 py-3"
      data-mathblock=""
      contentEditable={false}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            LaTeX expression
          </label>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            placeholder="e.g. E = mc^2"
            rows={2}
            className="mt-1 w-full resize-y rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-[13px] outline-none focus:border-primary/50"
          />
        </div>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 overflow-x-auto rounded-md bg-background/70 px-3 py-2 text-center sm:min-w-[220px]">
            <span ref={previewRef} className="text-[15px]" />
          </div>
          <button
            type="button"
            onClick={deleteNode}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
            aria-label="Remove equation"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export const MathBlock = Node.create({
  name: "mathBlock",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex") ?? "",
        renderHTML: (attributes) => ({ "data-latex": attributes.latex }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-mathblock]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const latex = typeof node.attrs.latex === "string" ? node.attrs.latex : "";
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-mathblock": "" }),
      ["span", { class: "math-source" }, latex],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathView);
  },
});
