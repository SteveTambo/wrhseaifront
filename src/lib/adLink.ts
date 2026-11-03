export function isSafeAdLink(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeStorefrontPath(value: string): boolean {
  try {
    const url = new URL(value, "https://www.wrhse.top");
    return (
      url.origin === "https://www.wrhse.top" &&
      url.pathname.startsWith("/store/") &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
