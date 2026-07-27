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
    <div className={cn("prose prose-sm dark:prose-invert max-w-none", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}
