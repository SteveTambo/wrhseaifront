import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";

// Admin surface — store vetting. Uses the logged-in account's own cookie,
// same as the merchant catalog writes; the server re-checks the isAdmin
// flag against the database on every request, so nothing here is trusted
// on the strength of the client having rendered the page.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});
attachSessionExpiry(client); // see lib/sessionExpiry.js

// GET /admin/stores?status=... — the vetting queue plus per-status counts.
export async function fetchStoresForReview(status) {
  const { data } = await client.get("/admin/stores", {
    params: status && status !== "ALL" ? { status } : undefined,
  });
  return data; // { data: [...], counts: { PENDING, APPROVED, REJECTED } }
}

// PATCH /admin/stores/:id/status — one endpoint for every transition, so
// suspending a live store and reversing a mistaken rejection are the same
// operation rather than special cases.
export async function setStoreStatus(id, status, note) {
  const { data } = await client.patch(`/admin/stores/${id}/status`, { status, note });
  return data.data;
}

// GET /admin/reports?status=OPEN — grouped by target, worst first.
export async function fetchReports(status) {
  const { data } = await client.get("/admin/reports", { params: { status } });
  return data; // { data: [groups], counts: { OPEN, ACTIONED, DISMISSED } }
}

// PATCH /admin/reports/target — resolves every report about one target
// that's currently in fromStatus. Per target, not per report: the admin
// decides about the store, not about each person who complained about
// it. fromStatus (the tab the group was fetched under) is required — the
// server scopes its update to it so resolving a group can never touch a
// DIFFERENT report on the same target that a previous admin already
// reviewed under a different status (see admin.controller.js's comment
// on resolveReports for the bug this closed).
export async function resolveReports(targetType, targetId, status, fromStatus) {
  const { data } = await client.patch("/admin/reports/target", {
    targetType,
    targetId,
    status,
    fromStatus,
  });
  return data.data;
}
