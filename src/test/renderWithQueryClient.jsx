// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";

// Each render gets an isolated cache, just as each test gets fresh API mocks.
export function renderWithQueryClient(ui, options) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const rendered = render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    options,
  );
  return { ...rendered, queryClient: client };
}
