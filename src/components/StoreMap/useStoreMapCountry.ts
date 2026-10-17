import { useEffect, useRef, useState } from "react";
import { detectCountry } from "../../lib/detectCountry";
import { SUPPORTED_COUNTRIES } from "../../lib/deliveryLocations";

export function useStoreMapCountry() {
  const [country, setCountry] = useState("");
  const countryChosenRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((detectedCountry) => {
      if (!cancelled && !countryChosenRef.current) {
        const normalized = String(detectedCountry || "ke").toUpperCase();
        setCountry(
          SUPPORTED_COUNTRIES.includes(normalized) ? normalized : "KE",
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { country, setCountry, countryChosenRef };
}
