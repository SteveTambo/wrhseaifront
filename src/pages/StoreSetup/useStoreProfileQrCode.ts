import { useCallback, useState } from "react";

export interface StoreProfileLink {
  kind: "public" | "private";
  url: string;
}

export default function useStoreProfileQrCode(
  storeLink: StoreProfileLink | null,
) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrGenerating, setQrGenerating] = useState(false);

  const showQrCode = useCallback(async () => {
    if (!storeLink) return;
    setQrDialogOpen(true);
    setQrError(null);
    setQrCodeUrl(null);
    setQrGenerating(true);
    try {
      const QRCode = await import("qrcode");
      setQrCodeUrl(
        await QRCode.toDataURL(storeLink.url, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
        }),
      );
    } catch {
      setQrError("Could not generate the QR code. Please try again.");
    } finally {
      setQrGenerating(false);
    }
  }, [storeLink]);

  return {
    qrCodeUrl,
    qrDialogOpen,
    setQrDialogOpen,
    qrError,
    qrGenerating,
    showQrCode,
  };
}
