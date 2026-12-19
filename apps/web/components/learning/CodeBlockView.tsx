"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { common, createLowlight } from "lowlight";

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const lowlight = createLowlight(common);

function classNameOf(node: HastNode): string {
  const cls = node.properties?.className;
  if (Array.isArray(cls)) return cls.filter((c) => typeof c === "string").join(" ");
  return typeof cls === "string" ? cls : "";
}

const ALLOWED_TAGS = new Set(["span", "a", "em", "strong", "code", "br", "small", "kbd", "samp"]);

function hastToReact(node: HastNode, key: number): ReactNode {
  if (node.type === "text") return node.value ?? "";
  if (node.type === "element" && node.tagName === "br") return <br key={key} />;
  if (node.type !== "element" || !node.tagName || !ALLOWED_TAGS.has(node.tagName)) {
    return (node.children ?? []).map((child, index) => hastToReact(child, index));
  }
  const children = (node.children ?? []).map((child, index) => hastToReact(child, index));
  const className = classNameOf(node);
  const href = typeof node.properties?.href === "string" ? node.properties.href : null;
  const safeHref = href && /^(https?:\/\/|mailto:|\/)/i.test(href) ? href : null;
  if (node.tagName === "a" && safeHref) {
    return (
      <a key={key} href={safeHref} target="_blank" rel="noopener noreferrer" className={className || undefined}>
        {children}
      </a>
    );
  }
  const Tag = node.tagName as "span" | "em" | "strong" | "code" | "small" | "kbd" | "samp";
  return (
    <Tag key={key} className={className || undefined}>
      {children}
    </Tag>
  );
}

export default function CodeBlockView({
  code,
  language,
}: {
  code?: unknown;
  language?: unknown;
}) {
  const source = typeof code === "string" ? code : "";
  const lang = typeof language === "string" && language ? language : "text";
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(() => {
    try {
      const registered = lowlight.registered(lang) ? lang : "text";
      const tree = lowlight.highlight(registered, source);
      return hastToReact(tree, 0);
    } catch {
      return source;
    }
  }, [source, lang]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <figure className="lesson-code group my-5 overflow-hidden rounded-xl border border-border/70 bg-[#0d1117]">
      <figcaption className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
          {lang}
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition-colors hover:bg-white/10 hover:text-zinc-100"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </figcaption>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed text-zinc-200">
        <code className={`hljs language-${lang}`}>{highlighted}</code>
      </pre>
    </figure>
  );
}
