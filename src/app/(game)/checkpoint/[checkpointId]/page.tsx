import { notFound } from "next/navigation";

import { getCheckpointQuiz } from "@/lib/content";
import { getRequestLocale } from "@/lib/i18n/server";
import { CheckpointClient } from "./checkpoint-client";

// Trang làm Checkpoint quiz — "Foundation Alert" killer feature (§6.2
// DESIGN.md / §3.2 initial-document.md, xem thiết kế đầy đủ §19). Server
// wrapper: `await params` (Next 15 convention) + lookup quiz qua
// `getCheckpointQuiz()` (server-only, touches `node:fs` — docs/DESIGN.md
// §17/§19, KHÔNG được gọi từ "use client" component) rồi giao phần
// tương tác/submit cho client component.
export default async function CheckpointPage({
  params,
}: {
  params: Promise<{ checkpointId: string }>;
}) {
  const { checkpointId } = await params;
  const locale = await getRequestLocale();
  const quiz = getCheckpointQuiz(checkpointId, locale);
  if (!quiz) {
    notFound();
  }
  return <CheckpointClient checkpointId={checkpointId} quiz={quiz} />;
}
