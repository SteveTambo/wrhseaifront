import { useState } from "react";
export const AGENT_LIST_PAGE_SIZE = 5;

export function useAgentListPage<T>(items: T[]) {
  const [requestedPage, setRequestedPage] = useState(1);
  const pageCount = Math.ceil(items.length / AGENT_LIST_PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));
  const visibleItems = items.slice(
    (page - 1) * AGENT_LIST_PAGE_SIZE,
    page * AGENT_LIST_PAGE_SIZE,
  );
  return { page, pageCount, setPage: setRequestedPage, visibleItems };
}
