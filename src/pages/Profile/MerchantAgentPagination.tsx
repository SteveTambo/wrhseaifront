import { useState } from "react";
import { Pagination, Stack, Typography } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

const PAGE_SIZE = 5;
type PaginationLabel =
  "agentAccess.writeRequestsPagination" | "agentAccess.integrationsPagination";

export function useAgentListPage<T>(items: T[]) {
  const [requestedPage, setRequestedPage] = useState(1);
  const pageCount = Math.ceil(items.length / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));
  const visibleItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return { page, pageCount, setPage: setRequestedPage, visibleItems };
}

export function AgentListPagination({
  label,
  page,
  pageCount,
  total,
  onChange,
}: {
  label: PaginationLabel;
  page: number;
  pageCount: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  if (pageCount <= 1) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, total);
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent="space-between"
      alignItems={{ xs: "flex-start", sm: "center" }}
      gap={1}
      className="merchantAgentPagination"
    >
      <Typography variant="caption" color="text.secondary">
        {t("agentAccess.paginationRange", { start, end, total })}
      </Typography>
      <Pagination
        size="small"
        count={pageCount}
        page={page}
        onChange={(_, nextPage) => onChange(nextPage)}
        aria-label={t(label)}
      />
    </Stack>
  );
}
