import React, { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Clock, X } from "lucide-react";
import { allServices, type ServiceDetail } from "@/data/serviceData";
import {
  MICRO_FUNNEL_PACKAGES,
  getPricingPackage,
  type PricingPackage,
} from "@shared/pricing";

interface ServiceSheetItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  priceLabel: string;
  deliveryTime: string;
  highlights: string[];
  pkg: PricingPackage | null;
}

interface ServicesTabProps {
  onOrder: (pkg: PricingPackage) => void;
  onModalChange: (open: boolean) => void;
}

const TOP_SERVICE_IDS = ["b01", "b02", "b03", "b08", "b09", "b12"];

function toSheetItemFromService(svc: ServiceDetail): ServiceSheetItem {
  const pkg = getPricingPackage(svc.id) || null;
  return {
    id: svc.id,
    title: svc.name,
    subtitle: svc.category,
    description: svc.fullDescription || svc.description,
    priceLabel: pkg ? pkg.displayPrice : String(svc.priceRange || svc.price),
    deliveryTime: svc.deliveryTime || pkg?.deliverySLA || "2–5 days",
    highlights: (svc.standardFeatures || []).slice(0, 4),
    pkg: pkg && pkg.price > 0 ? pkg : null,
  };
}

function toSheetItemFromMicro(pkg: PricingPackage): ServiceSheetItem {
  return {
    id: pkg.id,
    title: pkg.name,
    subtitle: "48-Hour Quick Fix",
    description: pkg.tagline,
    priceLabel: pkg.displayPrice,
    deliveryTime: pkg.deliverySLA,
    highlights: pkg.features.slice(0, 4),
    pkg,
  };
}

export const ServicesTab: React.FC<ServicesTabProps> = ({ onOrder, onModalChange }) => {
  const [selectedItem, setSelectedItem] = useState<ServiceSheetItem | null>(null);

  useEffect(() => {
    onModalChange(Boolean(selectedItem));
  }, [selectedItem, onModalChange]);

  const microItems = useMemo(
    () => MICRO_FUNNEL_PACKAGES.map(toSheetItemFromMicro),
    []
  );

  const topCatalogItems = useMemo(() => {
    const picked = TOP_SERVICE_IDS.map((id) => allServices.find((s) => s.id === id)).filter(
      (s): s is ServiceDetail => Boolean(s)
    );
    const list = picked.length > 0 ? picked : allServices.slice(0, 6);
    return list.map(toSheetItemFromService);
  }, []);

  return (
    <div className="px-4 pt-5 pb-28 space-y-6" data-testid="mobile-services-tab">
      <div className="space-y-1">
        <h1 className="text-xl font-black text-white">Services</h1>
        <p className="text-xs text-neutral-400">
          Pick a 48-hour quick fix or core business build. Fixed pricing, no hidden retainers.
        </p>
      </div>

      {/* 48-Hour Quick Fixes */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
          Quick Fixes (48 Hours)
        </h2>
        <div className="space-y-2.5">
          {microItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedItem(item)}
              data-testid={`service-card-${item.id}`}
              className="w-full text-left rounded-2xl bg-[#0C1018] hover:bg-[#111724] border border-white/10 p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{item.title}</p>
                <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">{item.description}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-sm font-black text-white">{item.priceLabel}</span>
                <p className="text-[10px] text-neutral-400">{item.deliveryTime}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Top Services from serviceData */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
          Top Business Services
        </h2>
        <div className="space-y-2.5">
          {topCatalogItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedItem(item)}
              data-testid={`service-card-${item.id}`}
              className="w-full text-left rounded-2xl bg-[#0C1018] hover:bg-[#111724] border border-white/10 p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-red-400">
                  {item.subtitle}
                </p>
                <p className="text-sm font-bold text-white truncate mt-0.5">{item.title}</p>
                <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">{item.description}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-sm font-black text-white">{item.priceLabel}</span>
                <p className="text-[10px] text-neutral-400">{item.deliveryTime}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Service Detail Bottom Sheet */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="service-detail-sheet"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0B0F17] border border-white/15 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-red-400">
                  {selectedItem.subtitle}
                </span>
                <h2 className="text-lg font-extrabold text-white mt-0.5">
                  {selectedItem.title}
                </h2>
                <p className="text-xs text-neutral-400 flex items-center gap-2 mt-1">
                  <strong className="text-white text-sm">{selectedItem.priceLabel}</strong>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {selectedItem.deliveryTime}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close service details"
                data-testid="service-detail-close-btn"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-neutral-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-neutral-300 leading-relaxed">{selectedItem.description}</p>

            {selectedItem.highlights.length > 0 && (
              <div className="space-y-2 rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400">
                  Included
                </p>
                {selectedItem.highlights.map((feat) => (
                  <div key={feat} className="flex items-start gap-2 text-xs text-neutral-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedItem.pkg ? (
              <button
                type="button"
                onClick={() => {
                  const targetPkg = selectedItem.pkg!;
                  setSelectedItem(null);
                  onOrder(targetPkg);
                }}
                data-testid="service-sheet-order-btn"
                className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                Order for {selectedItem.priceLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <Link
                href="/book-call"
                className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                Book a discovery call
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesTab;
