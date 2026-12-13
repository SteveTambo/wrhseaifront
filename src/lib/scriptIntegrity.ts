export type AuthorizedScript = {
  src: string;
  integrity?: string;
  owner: string;
  purpose: string;
};

export const AUTHORIZED_SCRIPTS: readonly AuthorizedScript[] = [
  {
    src: "https://static.cloudflareinsights.com/",
    owner: "Cloudflare",
    purpose: "Browser performance and availability analytics",
  },
];

const VITE_REACT_REFRESH_PREAMBLE = [
  'import { injectIntoGlobalHook } from "/@react-refresh";',
  "injectIntoGlobalHook(window);",
  "window.$RefreshReg$ = () => {};",
  "window.$RefreshSig$ = () => (type) => type;",
].join("\n");

function authorizedExternalScript(
  script: HTMLScriptElement,
): AuthorizedScript | undefined {
  return AUTHORIZED_SCRIPTS.find((entry) =>
    entry.src.endsWith("/")
      ? script.src.startsWith(entry.src)
      : script.src === entry.src,
  );
}

export function isAuthorizedScript(
  script: HTMLScriptElement,
  origin = window.location.origin,
): boolean {
  if (!script.src) {
    const type = (script.type || "").trim().toLowerCase();
    if (type === "application/ld+json") return true;

    const source = (script.textContent || "").trim().replace(/\r\n/g, "\n");
    return (
      import.meta.env.DEV &&
      type === "module" &&
      source === VITE_REACT_REFRESH_PREAMBLE
    );
  }

  let url: URL;
  try {
    url = new URL(script.src);
  } catch {
    return false;
  }

  if (url.origin === origin) return true;

  const authorized = authorizedExternalScript(script);
  if (!authorized) return false;
  if (!authorized.integrity) return true;
  return (
    script.integrity === authorized.integrity &&
    script.crossOrigin === "anonymous"
  );
}

export function startScriptIntegrityMonitor(): () => void {
  if (
    typeof window === "undefined" ||
    typeof MutationObserver === "undefined"
  ) {
    return () => {};
  }

  const reportUnauthorized = (script: HTMLScriptElement) => {
    const source =
      script.src || `inline:${(script.textContent || "").trim().slice(0, 80)}`;
    console.error("[Security] Unauthorized or changed script blocked:", source);
  };

  const checkScript = (node: Node) => {
    if (!(node instanceof HTMLScriptElement)) return;
    if (isAuthorizedScript(node)) return;
    reportUnauthorized(node);
    node.remove();
  };

  const scan = () => {
    document.querySelectorAll("script").forEach((script) => {
      checkScript(script);
    });
  };

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        checkScript(node);
        if (node instanceof Element) {
          node.querySelectorAll("script").forEach(checkScript);
        }
      });
    });
  });

  scan();
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const interval = window.setInterval(scan, 30_000);
  return () => {
    observer.disconnect();
    window.clearInterval(interval);
  };
}
