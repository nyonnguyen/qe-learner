"use client";

import { MarkdownContent } from "@/components/ui/markdown-content";
import { firstVideoEmbed } from "@/lib/chat/video-embed";

// Render one chat message (docs/DESIGN.md §59.5).
//
// Markdown + auto-linking comes from `MarkdownContent` (`react-markdown`,
// already in the project — §54). Two safety properties inherited from there and
// relied on here: no `rehype-raw` (so typed HTML is escaped, not executed) and
// react-markdown's default URL transform (so `[x](javascript:...)` is stripped).
//
// Video: at most ONE embed per message, the first recognised link. The rest stay
// plain links — ten iframes in one message is a dead page.
export function MessageBody({ body }: { body: string }) {
  const embed = firstVideoEmbed(body);

  return (
    <div className="flex flex-col gap-2">
      <MarkdownContent
        text={body}
        className="prose-p:my-1 prose-pre:my-2 prose-headings:my-1 break-words prose-a:break-all"
      />
      {embed ? (
        <figure className="m-0 overflow-hidden rounded-lg border border-border">
          <div className="relative aspect-video w-full max-w-md bg-black/40">
            <iframe
              src={embed.embedSrc}
              title={`Video ${embed.provider} ${embed.id}`}
              // `src` is built from a hardcoded template + a charset-validated
              // id (see `parseVideoEmbed`) — never a raw user string.
              className="absolute inset-0 size-full"
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </figure>
      ) : null}
    </div>
  );
}
