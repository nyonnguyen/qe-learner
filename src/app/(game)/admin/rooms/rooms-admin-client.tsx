"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleDot, Plus, UserMinus, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminRoom {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  archived: boolean;
  memberCount: number;
  messageCount: number;
  members: { userId: string; role: "OWNER" | "MEMBER"; label: string }[];
}

interface LearnerOption {
  id: string;
  label: string;
  online: boolean;
}

export function RoomsAdminClient({ learners }: { learners: LearnerOption[] }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-rooms"],
    queryFn: async () => {
      const response = await fetch("/api/admin/rooms");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as { rooms: AdminRoom[] };
    },
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [seedMembers, setSeedMembers] = useState<Set<string>>(new Set());

  const createRoom = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description: description || null, userIds: [...seedMembers] }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error ?? `HTTP ${response.status}`);
      return json as { room: { id: string; name: string } };
    },
    onSuccess: () => {
      setName("");
      setDescription("");
      setSeedMembers(new Set());
      queryClient.invalidateQueries({ queryKey: ["admin-rooms"] });
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });

  const changeMembers = useMutation({
    mutationFn: async (input: { roomId: string; action: "add" | "remove"; userIds: string[] }) => {
      const response = await fetch(`/api/admin/rooms/${input.roomId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: input.action, userIds: input.userIds }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error ?? `HTTP ${response.status}`);
      return json as { added?: number; removed?: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-rooms"] });
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });

  function toggleSeed(userId: string) {
    setSeedMembers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-xl border border-border bg-card/40 p-4">
        <h2 className="font-heading text-lg font-semibold">Tạo nhóm mới</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            Tên nhóm
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              placeholder="vd: Nhóm ôn Hành Tinh 2"
              className="rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Mô tả (tuỳ chọn)
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              className="rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <fieldset className="mt-3">
          <legend className="text-sm">Thêm học viên vào nhóm ({seedMembers.size} đã chọn)</legend>
          <div className="mt-2 flex max-h-56 flex-wrap gap-2 overflow-y-auto rounded-lg border border-border p-2">
            {learners.map((learner) => (
              <label
                key={learner.id}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-xs transition",
                  seedMembers.has(learner.id) ? "border-primary bg-primary/10" : "border-border"
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={seedMembers.has(learner.id)}
                  onChange={() => toggleSeed(learner.id)}
                />
                {learner.online ? <CircleDot className="size-3 text-emerald-500" aria-hidden /> : null}
                {learner.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-3 flex items-center gap-3">
          <Button onClick={() => createRoom.mutate()} disabled={name.trim().length === 0 || createRoom.isPending} className="gap-1.5">
            <Plus className="size-4" aria-hidden />
            {createRoom.isPending ? "Đang tạo…" : "Tạo nhóm"}
          </Button>
          {createRoom.isError ? (
            <span className="text-sm text-destructive">{(createRoom.error as Error).message}</span>
          ) : null}
          {createRoom.isSuccess ? <span className="text-sm text-emerald-500">Đã tạo nhóm.</span> : null}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">Nhóm hiện có</h2>
        {isLoading ? <p className="text-sm text-muted-foreground">Đang tải…</p> : null}
        {data?.rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có nhóm nào.</p>
        ) : null}
        {data?.rooms.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            learners={learners}
            onChange={(action, userIds) => changeMembers.mutate({ roomId: room.id, action, userIds })}
            pending={changeMembers.isPending}
          />
        ))}
        {changeMembers.isError ? (
          <p className="text-sm text-destructive">{(changeMembers.error as Error).message}</p>
        ) : null}
      </section>
    </div>
  );
}

function RoomCard({
  room,
  learners,
  onChange,
  pending,
}: {
  room: AdminRoom;
  learners: LearnerOption[];
  onChange: (action: "add" | "remove", userIds: string[]) => void;
  pending: boolean;
}) {
  const memberIds = new Set(room.members.map((m) => m.userId));
  const candidates = learners.filter((l) => !memberIds.has(l.id));
  const [toAdd, setToAdd] = useState("");

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">
            {room.name}
            {room.archived ? <span className="ml-2 text-xs text-muted-foreground">(đã lưu trữ)</span> : null}
          </h3>
          {room.description ? <p className="text-sm text-muted-foreground">{room.description}</p> : null}
          <p className="mt-1 text-xs text-muted-foreground">
            {room.memberCount} thành viên · {room.messageCount} tin nhắn
          </p>
        </div>
        {/* Admin chỉ mở được nhóm mình là thành viên (§59.5) — với nhóm do
            chính mình tạo thì luôn đúng, vì người tạo tự động là OWNER. */}
        <Link href={`/rooms/${room.id}`} className="text-sm text-primary underline-offset-2 hover:underline">
          Mở nhóm
        </Link>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {room.members.map((member) => (
          <li key={member.userId} className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs">
            {member.label}
            {member.role === "OWNER" ? <span className="text-muted-foreground">(chủ nhóm)</span> : null}
            <button
              type="button"
              aria-label={`Xoá ${member.label} khỏi nhóm`}
              disabled={pending}
              onClick={() => onChange("remove", [member.userId])}
              className="text-muted-foreground transition hover:text-destructive"
            >
              <UserMinus className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      {candidates.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-sm">
            <span className="sr-only">Chọn học viên để thêm</span>
            <select
              value={toAdd}
              onChange={(event) => setToAdd(event.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            >
              <option value="">— Chọn học viên —</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!toAdd || pending}
            onClick={() => {
              onChange("add", [toAdd]);
              setToAdd("");
            }}
          >
            <UserPlus className="size-4" aria-hidden />
            Thêm
          </Button>
        </div>
      ) : null}
    </div>
  );
}
