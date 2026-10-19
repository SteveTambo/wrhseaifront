import { config } from "../config";
import i18n from "../i18n";
import { cloudinaryUrl } from "./cloudinaryImage";

export const PUBLIC_SITE_URL = (
  config.publicSiteUrl || window.location.origin
).replace(/\/+$/, "");

export async function loadLogoDataUrl(
  url: string | null | undefined,
): Promise<{ dataUrl: string; ratio: number } | null> {
  if (!url) return null;
  try {
    const src = cloudinaryUrl(url, 240);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.crossOrigin = "anonymous";
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(new Error(i18n.t("ui.orderPdfShared.logoFailedToLoad")));
      element.src = src;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      ratio: img.naturalWidth / img.naturalHeight,
    };
  } catch {
    return null;
  }
}
