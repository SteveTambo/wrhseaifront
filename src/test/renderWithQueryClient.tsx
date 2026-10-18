import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

type QueryRenderOptions = Omit<RenderOptions, "wrapper">;

// Each render gets an isolated cache, just as each test gets fresh API mocks.
export function renderWithQueryClient(
  ui: ReactElement,
  options?: QueryRenderOptions,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const rendered = render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    options,
  );
  return { ...rendered, queryClient: client };
}
