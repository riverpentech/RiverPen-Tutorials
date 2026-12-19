"use client";

import { useState } from "react";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import { Trash2 } from "lucide-react";
import { CALLOUT_KINDS, isCalloutKind, type CalloutKind } from "@/lib/lesson-content";

const KIND_ORDER: CalloutKind[] = [
  "info",
  "important",
  "warning",
  "tip",
  "definition",
  "example",
  "exercise",
  "takeaway",
  "objectives",
  "summary",
];

function CalloutView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const kind: CalloutKind = isCalloutKind(node.attrs.kind) ? node.attrs.kind : "info";
  const [title, setTitle] = useState<string>(node.attrs.title ?? "");
  const [draft, setDraft] = useState(title);

  const commitTitle = () => {
    const next = draft.trim();
    setTitle(next);
    if (next !== (node.attrs.title ?? "")) updateAttributes({ title: next });
  };

  return (
    <NodeViewWrapper
      className="callout-node my-4 rounded-xl border-l-4 border-primary/50 bg-primary/[0.05] px-4 py-3"
      data-callout={kind}
    >
      <div className="mb-2 flex items-center gap-2" contentEditable={false}>
        <select
          value={kind}
          onChange={(event) => updateAttributes({ kind: event.target.value })}
          className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
          aria-label="Callout type"
        >
          {KIND_ORDER.map((value) => (
            <option key={value} value={value}>
              {CALLOUT_KINDS[value].label}
            </option>
          ))}
        </select>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitTitle();
            }
          }}
          placeholder={CALLOUT_KINDS[kind].label}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-[13px] font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-border focus:bg-background"
        />
        <button
          type="button"
          onClick={deleteNode}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
          aria-label="Remove callout"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <NodeViewContent className="space-y-2 text-[15px] leading-relaxed" />
    </NodeViewWrapper>
  );
}

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "info",
        parseHTML: (element) => element.getAttribute("data-kind") ?? "info",
        renderHTML: (attributes) => ({ "data-kind": attributes.kind }),
      },
      title: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-title") ?? "",
        renderHTML: (attributes) => ({ "data-title": attributes.title }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-callout": "" }),
      ["div", { "data-callout-title": "" }, HTMLAttributes["data-title"] ?? ""],
      ["div", {}, 0],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});
