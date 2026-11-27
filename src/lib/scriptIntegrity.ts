export const CLOUDINARY_UPLOAD_WIDGET_SCRIPT =
  "https://upload-widget.cloudinary.com/global/all.js";

export const CLOUDINARY_UPLOAD_WIDGET_INTEGRITY =
  "sha384-9+4CCPWUUXTFa6eWMlJsTPC3SzXygSyW/NAmK01Bs5KSDeuBlCAws1sGUbZWK2JA";

export type AuthorizedScript = {
  src: string;
  integrity?: string;
  owner: string;
  purpose: string;
};

export const AUTHORIZED_SCRIPTS: readonly AuthorizedScript[] = [
  {
    src: CLOUDINARY_UPLOAD_WIDGET_SCRIPT,
    integrity: CLOUDINARY_UPLOAD_WIDGET_INTEGRITY,
    owner: "Cloudinary",
    purpose: "Merchant image and advertising uploads",
  },
  {
    src: "https://static.cloudflareinsights.com/",
    owner: "Cloudflare",
    purpose: "Browser performance and availability analytics",
  },
];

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
    return type === "application/ld+json";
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

export function prepareAuthorizedScript(
  script: HTMLScriptElement,
  src: string,
): boolean {
  const authorized = AUTHORIZED_SCRIPTS.find((entry) => entry.src === src);
  if (!authorized) return false;
  script.src = authorized.src;
  if (authorized.integrity) script.integrity = authorized.integrity;
  script.crossOrigin = "anonymous";
  return true;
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
