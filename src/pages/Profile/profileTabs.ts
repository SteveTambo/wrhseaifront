export type ProfileTab =
  "account" | "team" | "wallet" | "advertising" | "subscriptions" | "delivery";

export function profileTabFromQuery(
  value: string | null,
  accountMode?: "CONSUMER" | "BUSINESS" | null,
): ProfileTab {
  if (
    accountMode === "CONSUMER" &&
    (value === "team" || value === "advertising")
  )
    return "account";
  if (value === "delivery" && accountMode !== "CONSUMER") return "account";
  return value === "team" ||
    value === "wallet" ||
    value === "advertising" ||
    value === "subscriptions" ||
    value === "delivery"
    ? value
    : "account";
}
