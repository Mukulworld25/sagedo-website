import React, { Suspense, useEffect, useRef, useState } from "react";

interface LazyBelowFoldProps {
  children: React.ReactNode;
  minHeight?: number;
  rootMargin?: string;
}

/**
 * Defers downloading and mounting heavy below-the-fold sections until the visitor
 * approaches them, keeping initial mobile bundle and main-thread work small with near-zero CLS.
 */
export default function LazyBelowFold({
  children,
  minHeight = 420,
  rootMargin = "450px",
}: LazyBelowFoldProps) {
  const [visible, setVisible] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (visible) return;
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    if (hostRef.current) {
      observer.observe(hostRef.current);
    }

    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return (
    <div
      ref={hostRef}
      style={visible ? undefined : { minHeight: `${minHeight}px` }}
      className="below-fold-opt"
    >
      {visible ? <Suspense fallback={<div style={{ minHeight: `${minHeight}px` }} />}>{children}</Suspense> : null}
    </div>
  );
}
