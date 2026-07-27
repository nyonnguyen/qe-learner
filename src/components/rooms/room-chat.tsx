"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMarkRoomRead, useRoomMessages, useSendRoomMessage } from "@/lib/api/social";
import { useT } from "@/lib/i18n/context";
import { EmojiPicker } from "./emoji-picker";
import { MessageBody } from "./message-body";

// Chat view for one room (docs/DESIGN.md §59.5). Polls every 4s while open.
const MAX_LENGTH = 4000;

export function RoomChat({ roomId, roomName }: { roomId: string; roomName: string }) {
  const { t } = useT();
  const { data, isLoading, isError } = useRoomMessages(roomId);
  const send = useSendRoomMessage(roomId);
  const markRead = useMarkRoomRead(roomId);
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMessageId = data?.messages.at(-1)?.id ?? null;

  // Mark read whenever the newest message changes while this view is open —
  // covers both "opened the room" and "a message arrived while I was reading".
  const markReadRef = useRef(markRead.mutate);
  markReadRef.current = markRead.mutate;
  useEffect(() => {
    markReadRef.current();
  }, [roomId, lastMessageId]);

  // Follow the conversation. `lastMessageId` (not the array identity) as the
  // trigger, so a poll that returns no new messages doesn't yank the viewport
  // while someone is scrolled up reading history.
  useEffect(() => {
    if (lastMessageId) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lastMessageId]);

  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current;
    if (!textarea) {
      setDraft((prev) => prev + emoji);
      return;
    }
    const start = textarea.selectionStart ?? draft.length;
    const end = textarea.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    setDraft(next);
    // Restore the caret after the inserted emoji instead of jumping to the end.
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + emoji.length;
      textarea.setSelectionRange(caret, caret);
    });
  }

  function submit() {
    const body = draft.trim();
    if (body.length === 0 || send.isPending) return;
    send.mutate(body, { onSuccess: () => setDraft("") });
  }

  return (
    <section className="flex min-h-[60vh] flex-col rounded-xl border border-border bg-card/60" aria-label={roomName}>
      <div className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-live="polite" aria-relevant="additions">
        {isLoading ? <p className="text-sm text-muted-foreground">{t("rooms.loading")}</p> : null}
        {isError ? <p className="text-sm text-destructive">{t("rooms.loadError")}</p> : null}
        {data && data.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("rooms.empty")}</p>
        ) : null}
        {data?.messages.map((message) => (
          <article
            key={message.id}
            className={
              message.mine
                ? "ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-primary/15 px-3 py-2"
                : "mr-auto max-w-[85%] rounded-lg rounded-bl-sm bg-muted px-3 py-2"
            }
          >
            <header className="mb-1 flex items-baseline gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{message.authorName}</span>
              <time dateTime={message.createdAt}>
                {new Date(message.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
              </time>
            </header>
            <MessageBody body={message.body} />
          </article>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <EmojiPicker onSelect={insertEmoji} />
        <label className="flex-1">
          <span className="sr-only">{t("rooms.messageLabel")}</span>
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter makes a new line — the convention every
              // chat app uses; markdown code blocks still work via Shift+Enter.
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={2}
            maxLength={MAX_LENGTH}
            placeholder={t("rooms.placeholder")}
            className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <Button type="submit" size="sm" disabled={draft.trim().length === 0 || send.isPending} className="gap-1.5">
          <Send className="size-4" aria-hidden />
          {send.isPending ? t("rooms.sending") : t("rooms.send")}
        </Button>
      </form>
      {send.isError ? (
        <p className="px-3 pb-3 text-sm text-destructive">{(send.error as Error).message}</p>
      ) : null}
      <p className="px-3 pb-3 text-xs text-muted-foreground">{t("rooms.formatHint")}</p>
    </section>
  );
}
