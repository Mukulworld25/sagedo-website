import React, { useState, useRef, useEffect, useId } from "react";
import { HelpCircle, X } from "lucide-react";
import { getGlossaryEntry, GlossaryKey } from "@/data/glossary";

interface TermProps {
  term: GlossaryKey | string;
  children?: React.ReactNode;
}

export function Term({ term, children }: TermProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();
  const entry = getGlossaryEntry(term);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  if (!entry) {
    return <span>{children ?? term}</span>;
  }

  return (
    <span ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        data-testid={`term-${entry.term.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
        className="inline-flex items-center gap-1 font-semibold text-amber-300 underline decoration-dotted decoration-amber-400/70 underline-offset-4 hover:text-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-0.5 cursor-pointer"
      >
        <span>{children ?? entry.term}</span>
        <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <span
          id={popoverId}
          role="dialog"
          aria-label={`Plain-English meaning of ${entry.term}`}
          className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto bottom-4 sm:bottom-auto sm:top-full sm:mt-2 z-50 sm:w-80 p-3.5 rounded-xl bg-neutral-950 border border-amber-500/40 shadow-2xl text-left block"
        >
          <span className="flex items-start justify-between gap-2 mb-1">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
              {entry.term}: {entry.plainTitle}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Close ${entry.term} explanation`}
              className="p-0.5 rounded text-neutral-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
          <span className="block text-xs text-neutral-200 leading-relaxed font-sans font-normal">
            {entry.explanation}
          </span>
        </span>
      )}
    </span>
  );
}
