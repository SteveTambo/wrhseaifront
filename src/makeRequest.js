// Alias of the shared API client. The client, its interceptors and their
// ordering live in api/httpClient.ts. This path is kept so existing imports
// and `vi.mock("../makeRequest")` calls keep working.
export { http as makeRequest } from "./api/httpClient";
