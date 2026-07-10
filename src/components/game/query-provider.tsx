"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Single TanStack Query client for the (game) route group — map/planet pages
// fetch the real `GET /api/progress/state` endpoint through this. One
// `QueryClient` instance per component-tree mount (React state, not module
// scope) so it doesn't leak between users/requests during SSR.
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        refetchOnWindowFocus: false,
      },
    },
  }));

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
