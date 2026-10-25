/**
 * Schedules the background EVM payment check. IVANA's database suspends after
 * five idle minutes, so only a payment actually in flight is polled quickly:
 * everything else waits the full ceiling, repeated "still pending" answers
 * back off, a hidden tab is not polled at all, and an unrecoverable attempt
 * stops the timer.
 */
export const FAST_POLL_MS = 15_000;
export const MAX_POLL_MS = 5 * 60_000;
const FAST_POLLS = 8;

export type PollOutcome = "inflight" | "idle" | "error" | "stop";

type PageVisibility = Pick<
  Document,
  "hidden" | "addEventListener" | "removeEventListener"
>;

export function nextPollDelay(outcome: PollOutcome, streak: number) {
  if (outcome === "idle") return MAX_POLL_MS;
  if (outcome === "inflight" && streak < FAST_POLLS) return FAST_POLL_MS;
  return Math.min(
    MAX_POLL_MS,
    FAST_POLL_MS * 2 ** Math.max(0, streak - FAST_POLLS + 1),
  );
}

export function startEvmRecoveryPolling(
  check: () => Promise<PollOutcome>,
  page: PageVisibility = document,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let streak = 0;
  let running = false;

  const schedule = (delay: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void run(), delay);
  };
  const run = async () => {
    clearTimeout(timer);
    if (stopped || running) return;
    // A hidden tab waits for visibilitychange instead of polling.
    if (page.hidden) return;
    running = true;
    let outcome: PollOutcome;
    try {
      outcome = await check();
    } catch {
      outcome = "error";
    }
    running = false;
    if (outcome === "stop") {
      stopped = true;
      return;
    }
    streak = outcome === "idle" ? 0 : streak + 1;
    schedule(nextPollDelay(outcome, streak));
  };
  const onVisibility = () => {
    if (!page.hidden) void run();
  };
  page.addEventListener("visibilitychange", onVisibility);
  void run();
  return () => {
    stopped = true;
    clearTimeout(timer);
    page.removeEventListener("visibilitychange", onVisibility);
  };
}
