"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";

// Client hooks for the social layer (docs/DESIGN.md §59.3/§59.5).
//
// Realtime = POLLING (confirmed scope decision §59.1): no SSE, no WebSocket.
// Two intervals only:
//   - heartbeat 25s  — presence + unread badges, runs on every `(game)` page
//   - messages 4s    — only while a room is actually open
// Both stop when the tab is hidden (TanStack Query's default
// `refetchIntervalInBackground: false`), so a forgotten tab neither reports the
// learner as online forever nor polls the DB all night.

export const HEARTBEAT_INTERVAL_MS = 25_000;
export const MESSAGES_INTERVAL_MS = 4_000;

export interface HeartbeatResponse {
  unreadNotifications: number;
  rooms: { id: string; name: string; unread: number }[];
}

export interface NotificationItem {
  id: string;
  type: "ADMIN_MESSAGE" | "RECOMMENDATION" | "SYSTEM" | "ROOM_MESSAGE";
  title: string;
  body: string;
  linkHref: string | null;
  read: boolean;
  createdAt: string;
}

export interface RoomSummary {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  messageCount: number;
  unread: number;
  lastMessage: { body: string; author: string; createdAt: string } | null;
}

export interface RoomMessageItem {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorImage?: string | null;
  mine: boolean;
}

async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail?.error ?? `Request failed (HTTP ${response.status})`);
  }
  return response.json();
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed (HTTP ${response.status})`);
  }
  return response.json();
}

/**
 * Presence ping + unread counters in one request. Mounted once, in `GameNav`
 * (the only component present on every `(game)` page) — mounting it twice would
 * double the write rate for no benefit.
 */
export function useHeartbeat() {
  const pathname = usePathname();
  return useQuery({
    queryKey: ["heartbeat"],
    // The path is what the server derives `lastSeenModuleId` from; it is NOT
    // part of the query key, so navigating doesn't refire a request — the next
    // scheduled tick simply reports the new path.
    queryFn: () => postJson<HeartbeatResponse>("/api/presence/heartbeat", { path: pathname }),
    refetchInterval: HEARTBEAT_INTERVAL_MS,
    staleTime: 0,
    // A failed heartbeat is cosmetic (a stale badge); never surface it as an
    // error boundary or retry-storm.
    retry: false,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => getJson<{ unread: number; notifications: NotificationItem[] }>("/api/notifications"),
    staleTime: 5_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string } | { all: true }) => postJson<{ updated: number }>("/api/notifications/read", input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["heartbeat"] });
    },
  });
}

export function useRooms() {
  return useQuery({
    queryKey: ["rooms"],
    queryFn: () => getJson<{ rooms: RoomSummary[] }>("/api/rooms"),
    staleTime: 5_000,
  });
}

export function useRoomMessages(roomId: string) {
  return useQuery({
    queryKey: ["room-messages", roomId],
    queryFn: () =>
      getJson<{ room: { id: string; name: string; description: string | null }; messages: RoomMessageItem[] }>(
        `/api/rooms/${roomId}/messages`
      ),
    refetchInterval: MESSAGES_INTERVAL_MS,
    staleTime: 0,
  });
}

export function useSendRoomMessage(roomId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => postJson<{ message: RoomMessageItem }>(`/api/rooms/${roomId}/messages`, { body }),
    onSuccess: () => {
      // Refetch rather than hand-patching the cache: the poll owns the message
      // list, and two writers to the same list is how duplicate/missing
      // messages happen.
      queryClient.invalidateQueries({ queryKey: ["room-messages", roomId] });
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });
}

export function useMarkRoomRead(roomId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => postJson<{ ok: boolean }>(`/api/rooms/${roomId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["heartbeat"] });
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
