import React, { useEffect, useRef, useState } from "react";
type RevealTag = "div" | "h2" | "h3" | "li" | "span";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: RevealTag;
}

export function useReveal(
  options: IntersectionObserverInit = {},
): [React.RefObject<HTMLElement>, boolean] {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      // Fires a little way in, so things animate as they arrive rather
      // than after they're already sitting mid-screen.
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12, ...options },
    );

    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [ref, shown];
}

// `delay` staggers siblings. The motion itself is CSS, and the
// reduced-motion rule in the stylesheet flattens all of it for anyone who
// has asked their OS for that.
function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: RevealProps): React.ReactElement {
  const [ref, shown] = useReveal();
  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={`wiwReveal ${shown ? "isVisible" : ""} ${className}`.trim()}
      data-reveal-delay={delay}
    >
      {children}
    </Tag>
  );
}

export default Reveal;
