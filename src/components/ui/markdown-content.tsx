import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

export interface MarkdownContentProps {
  text: string;
  className?: string;
}

/**
 * Sole `react-markdown` import site (schemas/content.ts's `MdxRef` fields are
 * authored with real Markdown — headers/bold/lists/tables — this renders it
 * properly instead of literal `whitespace-pre-wrap` text). `remark-gfm` is
 * required specifically for table syntax used across DLC content. No
 * `rehype-raw` — content is author-trusted but there's no need to render raw
 * HTML, so keep that surface closed.
 */
export function MarkdownContent({ text, className }: MarkdownContentProps) {
  return (
    <div
      className={cn(
        // Board-theme prose (docs/DESIGN.md §60): body copy in dimmed ink so
        // headings and bold text carry the emphasis, links + inline code in
        // signal cyan, code blocks recessed onto the raised board because most
        // of them ARE terminal/test output.
        "prose prose-sm prose-invert max-w-none",
        "prose-headings:font-semibold prose-headings:text-ink",
        "prose-p:text-ink-dim prose-li:text-ink-dim prose-strong:text-ink",
        "prose-a:text-signal prose-a:no-underline hover:prose-a:underline",
        "prose-code:rounded prose-code:bg-board-raised prose-code:px-1.5 prose-code:py-0.5",
        "prose-code:font-mono prose-code:text-signal prose-code:before:content-none prose-code:after:content-none",
        "prose-pre:border prose-pre:border-hairline prose-pre:bg-board-raised prose-pre:text-ink-dim",
        "prose-blockquote:border-l-copper prose-blockquote:text-ink-dim",
        "prose-table:text-sm prose-th:text-ink prose-td:text-ink-dim",
        "prose-hr:border-hairline",
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}
