import type { CSSProperties, ReactNode } from "react";
import CalloutBlock from "@/components/learning/CalloutBlock";
import CodeBlockView from "@/components/learning/CodeBlockView";
import MathBlock from "@/components/learning/MathBlock";
import {
  safeCssColor,
  safeFontSize,
  safeLinkHref,
} from "@/lib/lesson-content";

type DocNode = {
  type?: unknown;
  attrs?: Record<string, unknown>;
  content?: unknown;
  marks?: unknown;
  text?: unknown;
};

function childrenOf(node: DocNode): DocNode[] {
  return Array.isArray(node.content)
    ? (node.content as DocNode[]).filter((child) => child && typeof child === "object")
    : [];
}

function marksOf(node: DocNode): Array<{ type?: unknown; attrs?: Record<string, unknown> }> {
  return Array.isArray(node.marks) ? (node.marks as Array<{ type?: unknown; attrs?: Record<string, unknown> }>) : [];
}

function renderMarkedText(text: string, marks: ReturnType<typeof marksOf>): ReactNode {
  let element: ReactNode = text;
  for (const mark of marks) {
    const type = mark?.type;
    const attrs = mark?.attrs ?? {};
    if (type === "bold") {
      element = <strong className="font-semibold text-foreground">{element}</strong>;
    } else if (type === "italic") {
      element = <em>{element}</em>;
    } else if (type === "strike") {
      element = <s className="text-muted-foreground">{element}</s>;
    } else if (type === "code") {
      element = (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-primary">
          {element}
        </code>
      );
    } else if (type === "underline") {
      element = <u className="underline decoration-1 underline-offset-2">{element}</u>;
    } else if (type === "highlight") {
      const color = safeCssColor(attrs.color);
      element = (
        <mark
          className="rounded-sm px-0.5"
          style={color ? { backgroundColor: color } : { backgroundColor: "var(--accent)" }}
        >
          {element}
        </mark>
      );
    } else if (type === "textStyle") {
      const color = safeCssColor(attrs.color);
      const fontSize = safeFontSize(attrs.fontSize);
      const style: CSSProperties = {};
      if (color) style.color = color;
      if (fontSize) style.fontSize = fontSize;
      if (color || fontSize) {
        element = <span style={style}>{element}</span>;
      }
    } else if (type === "link") {
      const href = safeLinkHref(attrs.href);
      if (href) {
        const external = /^https?:\/\//i.test(href);
        element = (
          <a
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
          >
            {element}
          </a>
        );
      }
    }
  }
  return element;
}

function renderInline(nodes: DocNode[]): ReactNode[] {
  return nodes.map((node, index) => {
    if (node.type === "hardBreak") return <br key={index} />;
    if (node.type === "text" && typeof node.text === "string") {
      return <span key={index}>{renderMarkedText(node.text, marksOf(node))}</span>;
    }
    return renderBlock(node, `inline-${index}`);
  });
}

function renderTableCell(tag: "td" | "th", node: DocNode, key: string): ReactNode {
  const Tag = tag;
  return (
    <Tag key={key} className="border border-border/70 px-3 py-2 align-top text-sm">
      <div className="space-y-1.5">{childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}</div>
    </Tag>
  );
}

function renderBlock(node: DocNode, key: string): ReactNode {
  const type = node.type;
  const attrs = node.attrs ?? {};

  switch (type) {
    case "doc":
      return <div key={key} className="space-y-3">{childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}</div>;
    case "paragraph":
      return (
        <p key={key} className="leading-relaxed text-foreground/90">
          {renderInline(childrenOf(node))}
        </p>
      );
    case "heading": {
      const level = typeof attrs.level === "number" ? Math.min(6, Math.max(1, Math.round(attrs.level))) : 2;
      const cls =
        level <= 2
          ? "mt-6 text-xl font-bold tracking-tight text-foreground"
          : level === 3
            ? "mt-5 text-lg font-bold text-foreground"
            : "mt-4 text-base font-semibold text-foreground";
      const Tag = level <= 2 ? "h3" : level === 3 ? "h4" : "h5";
      return (
        <Tag key={key} className={cls}>
          {renderInline(childrenOf(node))}
        </Tag>
      );
    }
    case "bulletList":
      return (
        <ul key={key} className="list-disc space-y-1.5 pl-6 marker:text-primary/60">
          {childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key} className="list-decimal space-y-1.5 pl-6 marker:text-muted-foreground">
          {childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}
        </ol>
      );
    case "listItem":
      return (
        <li key={key} className="leading-relaxed text-foreground/90">
          <div className="space-y-1.5">{childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}</div>
        </li>
      );
    case "blockquote":
      return (
        <blockquote key={key} className="border-l-4 border-primary/40 bg-muted/40 py-2 pl-4 pr-3 italic text-muted-foreground">
          <div className="space-y-2">{childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}</div>
        </blockquote>
      );
    case "codeBlock":
      return (
        <CodeBlockView
          key={key}
          code={childrenOf(node)
            .map((child) => (typeof child.text === "string" ? child.text : ""))
            .join("") || node.text}
          language={attrs.language}
        />
      );
    case "horizontalRule":
      return <hr key={key} className="my-6 border-border/70" />;
    case "table":
      return (
        <div key={key} className="my-4 overflow-x-auto rounded-xl border border-border/70">
          <table className="w-full border-collapse">
            <tbody>
              {childrenOf(node).map((row, i) => (
                <tr key={i} className="even:bg-muted/30">
                  {childrenOf(row).map((cell, j) =>
                    cell.type === "tableHeader"
                      ? renderTableCell("th", cell, `${key}-${i}-${j}`)
                      : renderTableCell("td", cell, `${key}-${i}-${j}`),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "image": {
      const src = safeLinkHref(attrs.src);
      if (!src || !/^https?:\/\//i.test(src)) return null;
      const alt = typeof attrs.alt === "string" ? attrs.alt : "";
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={key}
          src={src}
          alt={alt}
          loading="lazy"
          className="my-4 h-auto w-full rounded-xl border border-border/70"
        />
      );
    }
    case "callout":
      return (
        <CalloutBlock key={key} kind={attrs.kind} title={attrs.title}>
          {childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}
        </CalloutBlock>
      );
    case "mathBlock":
      return <MathBlock key={key} latex={attrs.latex} />;
    default:
      // Unknown node types are ignored; children are still rendered so
      // partially-supported documents degrade gracefully.
      return <div key={key}>{childrenOf(node).map((child, i) => renderBlock(child, `${key}-${i}`))}</div>;
  }
}

/** Renders a validated Tiptap/ProseMirror lesson document. */
export default function EducationalRenderer({ doc }: { doc: Record<string, unknown> }) {
  return <div className="lesson-content text-[15px]">{renderBlock(doc as DocNode, "root")}</div>;
}
