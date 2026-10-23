import React from "react";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { isValidSeating } from "../../lib/cinemaSeats";
import type { CinemaSeating } from "../../lib/cinemaSeats";
import { productDescription } from "../../lib/seoText";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import useJsonLd from "../../hooks/useJsonLd";
import type { ProductViewData } from "./ProductPageView";

type ProductPresentationOptions = {
  id?: string;
  data?: ProductViewData;
  storeName?: string;
  setQty: React.Dispatch<React.SetStateAction<number>>;
  setSeatIds: React.Dispatch<React.SetStateAction<string[]>>;
};

export function useProductPresentation({
  id,
  data,
  storeName,
  setQty,
  setSeatIds,
}: ProductPresentationOptions) {
  React.useEffect(() => {
    setQty(1);
    setSeatIds([]);
  }, [data?.id, setQty, setSeatIds]);

  const seating: CinemaSeating | null = isValidSeating(
    data?.cinemaScreening?.seating,
  )
    ? data.cinemaScreening.seating
    : null;
  const isCinemaListing = data?.admissionKind === "CINEMA";
  const cinemaCancelled =
    isCinemaListing && data?.cinemaScreening?.status === "CANCELLED";
  const cinemaSalesClosed =
    isCinemaListing &&
    Date.now() >= Date.parse(data?.cinemaScreening?.salesCloseAt || "");
  const cinemaSoldOut =
    isCinemaListing && Number(data?.quantity) <= 0 && !cinemaCancelled;
  const isSoldOut = data?.eventStage === "sold_out" || cinemaSoldOut;
  const takenSeats = data?.cinemaScreening?.takenSeats;

  React.useEffect(() => {
    if (!takenSeats?.length) return;
    setSeatIds((current) =>
      current.some((seatId) => takenSeats.includes(seatId))
        ? current.filter((seatId) => !takenSeats.includes(seatId))
        : current,
    );
  }, [takenSeats, setSeatIds]);

  const maxQty = data?.quantity && data.quantity > 0 ? data.quantity : 1;
  React.useEffect(() => {
    setQty((current) => Math.min(current, maxQty));
  }, [maxQty, setQty]);

  useDocumentMeta({
    title: data?.title,
    description: productDescription({
      title: data?.title,
      price: data?.price,
      storeName: storeName || data?.vendor,
      description: data?.description,
    }),
    path: `/product/${id}`,
  });

  useJsonLd(
    data
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: data.title,
          description: data.description || undefined,
          image: data.img ? cloudinaryUrl(data.img, 1000) : undefined,
          sku: String(data.id),
          brand: data.vendor?.trim()
            ? { "@type": "Brand", name: data.vendor.trim() }
            : undefined,
          offers: {
            "@type": "Offer",
            url: `https://www.wrhse.top/product/${id}`,
            priceCurrency: "USD",
            price: data.price,
            availability:
              Number(data.quantity) > 0 &&
              data.eventStage !== "sold_out" &&
              !cinemaSalesClosed &&
              !cinemaCancelled
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            seller: storeName
              ? { "@type": "Organization", name: storeName }
              : undefined,
          },
        }
      : null,
  );

  const eventEndDate = data?.eventDate ? new Date(data.eventDate) : null;
  const today = new Date();
  const eventHasPassed = Boolean(
    data?.eventStage &&
    eventEndDate &&
    !Number.isNaN(eventEndDate.getTime()) &&
    Date.UTC(
      eventEndDate.getUTCFullYear(),
      eventEndDate.getUTCMonth(),
      eventEndDate.getUTCDate(),
    ) < Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()),
  );
  const hasActionBar = Boolean(
    data?.quantity &&
    data.quantity > 0 &&
    !isSoldOut &&
    !cinemaSalesClosed &&
    !cinemaCancelled &&
    !eventHasPassed,
  );
  const actionBarRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const bar = actionBarRef.current;
    const root = document.documentElement;
    if (!hasActionBar || !bar) return undefined;

    document.body.classList.add("hasBottomBar");
    const publishHeight = (height: number) =>
      root.style.setProperty("--bottomBarH", `${height}px`);
    publishHeight(bar.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
      publishHeight((entry.target as HTMLDivElement).offsetHeight);
    });
    observer.observe(bar);

    return () => {
      observer.disconnect();
      document.body.classList.remove("hasBottomBar");
      root.style.removeProperty("--bottomBarH");
    };
  }, [hasActionBar]);

  const decrementQty = () => setQty((quantity) => Math.max(1, quantity - 1));
  const incrementQty = () =>
    setQty((quantity) => Math.min(maxQty, quantity + 1));

  return {
    seating,
    cinemaCancelled,
    cinemaSalesClosed,
    isSoldOut,
    takenSeats,
    maxQty,
    eventHasPassed,
    hasActionBar,
    actionBarRef,
    decrementQty,
    incrementQty,
  };
}
