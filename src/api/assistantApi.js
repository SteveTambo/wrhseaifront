// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { makeRequest } from "../makeRequest";
import { fetchMyOrders, fetchMyTickets } from "./storeApi";

// Storefront assistant — public, no auth (a browsing buyer is frequently
// not logged in at all). See AssistantWidget.jsx: every question is sent
// The widget sends a small bounded context window, without server-side
// conversation state.
// Returns { reply, products? } — products is only present when the
// backend's product-search fallback found catalog matches (see
// wrhseapi's controllers/assistant.controller.js).
export async function askAssistant(message, context = []) {
  const { data } = await makeRequest.post("/assistant/ask", {
    message,
    context,
  });
  return data;
}

// Merchant-only half of the same assistant — same shape, but tenant-
// scoped: can look up a ticket/order by code and answer count/revenue
// questions against the signed-in account's OWN store. makeRequest
// already sends the auth cookie (withCredentials: true), so this is the
// only difference from askAssistant. A 403 means the account has no
// registered tenant — AssistantWidget treats that as "not a merchant"
// and falls back to askAssistant instead of surfacing it as an error.
export async function askMerchantAssistant(message, context = []) {
  const { data } = await makeRequest.post("/assistant/merchant-ask", {
    message,
    context,
  });
  return data;
}

const PAGE_SIZE = 100;

const todayWindow = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
};

const isToday = (value, { start, end }) => {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date >= start && date < end;
};

async function fetchAllPages(fetchPage, totalCount, firstPage) {
  const pages = Math.ceil(totalCount / PAGE_SIZE);
  if (pages <= 1) return firstPage;
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, index) => fetchPage(index + 2)),
  );
  return [firstPage, ...rest].flat();
}

// These two operational questions are answered from the same tenant-scoped
// records as the merchant tabs. Everything else continues through the
// merchant assistant, so this does not broaden the assistant's data access.
export async function answerTodayMerchantMetric(message) {
  const text = message.toLowerCase();
  if (!text.includes("today")) return null;

  const asksCollectedOrders =
    /\b(order|orders|purchase|purchases)\b/.test(text) &&
    /\b(collected|picked up|picked-up|delivered)\b/.test(text);
  const asksScannedTickets =
    /\b(ticket|tickets|admission|admissions)\b/.test(text) &&
    /\b(scanned|redeemed|used|admitted)\b/.test(text);
  if (!asksCollectedOrders && !asksScannedTickets) return null;

  const window = todayWindow();
  const answers = [];

  if (asksCollectedOrders) {
    const first = await fetchMyOrders({
      status: "DELIVERED",
      page: 1,
      pageSize: PAGE_SIZE,
    });
    const orders = await fetchAllPages(
      (page) =>
        fetchMyOrders({ status: "DELIVERED", page, pageSize: PAGE_SIZE }).then(
          (result) => result.orders,
        ),
      first.totalCount,
      first.orders,
    );
    const count = orders.filter((order) =>
      isToday(order.deliveredAt, window),
    ).length;
    answers.push(
      `${count} ${count === 1 ? "order" : "orders"} collected today`,
    );
  }

  if (asksScannedTickets) {
    const first = await fetchMyTickets({
      status: "REDEEMED",
      page: 1,
      pageSize: PAGE_SIZE,
    });
    const tickets = await fetchAllPages(
      (page) =>
        fetchMyTickets({ status: "REDEEMED", page, pageSize: PAGE_SIZE }).then(
          (result) => result.tickets,
        ),
      first.totalCount,
      first.tickets,
    );
    const count = tickets.filter((ticket) =>
      isToday(ticket.redeemedAt, window),
    ).length;
    answers.push(
      `${count} ${count === 1 ? "ticket" : "tickets"} scanned today`,
    );
  }

  return { reply: answers.join(". ") + "." };
}
