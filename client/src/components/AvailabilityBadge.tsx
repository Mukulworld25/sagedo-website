import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import type { AvailabilitySummary, WorkBucket } from "@shared/availability";

interface AvailabilityResponse extends AvailabilitySummary {
  ok: boolean;
}

export function useAvailability() {
  return useQuery<AvailabilityResponse>({
    queryKey: ["/api/availability"],
    staleTime: 60_000,
    retry: 1,
  });
}

interface AvailabilityBadgeProps {
  bucket?: WorkBucket;
  compact?: boolean;
  className?: string;
}

/**
 * Displays the honest next available start date from /api/availability.
 * Zero invented urgency or scarcity.
 */
export function AvailabilityBadge({
  bucket = "short",
  compact = false,
  className = "",
}: AvailabilityBadgeProps) {
  const { data } = useAvailability();
  const slot = bucket === "build" ? data?.nextStartBuild : data?.nextStartShort;

  const text = slot
    ? `Next available start: ${slot.label}`
    : "Earliest start: 2 working days";

  const detail =
    !compact && bucket === "build" && data?.buildDurationRangeLabel
      ? ` (typical build: ${data.buildDurationRangeLabel})`
      : "";

  return (
    <div
      data-testid={`availability-badge-${bucket}`}
      className={`inline-flex items-center gap-1.5 text-xs text-emerald-300/95 font-medium ${className}`}
    >
      <CalendarClock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      <span>
        {text}
        {detail}
      </span>
    </div>
  );
}
