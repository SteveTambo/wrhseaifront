const STALE_SESSION =
  /NO_MATCHING_KEY|session topic doesn't exist|Pending session not found|No matching key\.( session topic| proposal)/i;

function messageOf(error: unknown) {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error)
    return String((error as { message: unknown }).message);
  return "";
}

export function isStaleWalletConnectError(error: unknown) {
  return STALE_SESSION.test(messageOf(error));
}

const STALE_REJECTION_GUARD = "wrhseIgnoreStaleWalletConnectRejections";

export function ignoreStaleWalletConnectRejections() {
  if (typeof window === "undefined") return;
  const target = window as Window & { [STALE_REJECTION_GUARD]?: true };
  if (target[STALE_REJECTION_GUARD]) return;
  target[STALE_REJECTION_GUARD] = true;
  window.addEventListener("unhandledrejection", (event) => {
    if (!isStaleWalletConnectError(event.reason)) return;
    event.preventDefault();
  });
}

export async function disconnectWalletConnectSession(session: {
  disconnect(): Promise<void>;
}) {
  try {
    await session.disconnect();
  } catch (error) {
    if (!isStaleWalletConnectError(error)) throw error;
  }
}
