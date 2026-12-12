import React from "react";
import { Home, MessageSquare, Package, Grid2X2, Menu } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { CONTACT } from "@shared/contact";
import type { MobileTab } from "../mobile-types";

const NAV_ITEMS: Array<{
  id: MobileTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Home", Icon: Home },
  { id: "bruno", label: "Bruno", Icon: MessageSquare },
  { id: "orders", label: "Orders", Icon: Package },
  { id: "services", label: "Services", Icon: Grid2X2 },
  { id: "more", label: "More", Icon: Menu },
];

export const AppHeader: React.FC<{
  userName?: string | null;
  onNavigateOrders: () => void;
}> = ({ userName, onNavigateOrders }) => {
  return (
    <header className="sticky top-0 z-40 h-14 px-4 flex items-center justify-between bg-[#04060A]/95 backdrop-blur-xl border-b border-white/10">
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src="/sagedo_logo_sm.webp"
          width={32}
          height={32}
          alt="SAGEDO"
          className="w-8 h-8 rounded-lg object-contain shrink-0 border border-red-500/25 bg-black"
        />
        <div className="min-w-0">
          <p className="font-black text-sm tracking-tight text-white leading-none">SAGEDO</p>
          <p className="text-[10px] font-medium text-neutral-400 truncate mt-0.5">
            AI + Human Business App
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onNavigateOrders}
        data-testid="header-account-pill"
        className="min-h-[36px] px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-xs font-semibold text-neutral-200 hover:bg-white/10 active:scale-95 transition-all truncate max-w-[140px]"
      >
        {userName ? userName.split(" ")[0] : "Sign in"}
      </button>
    </header>
  );
};

export const BottomNav: React.FC<{
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
}> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Mobile App Navigation"
      data-testid="mobile-bottom-nav"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#070A10]/95 backdrop-blur-xl pb-safe"
    >
      <div className="max-w-md mx-auto grid grid-cols-5 h-16 px-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              data-testid={`nav-tab-${id}`}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-xl transition-colors active:scale-95 ${
                active ? "text-red-400" : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className={`text-[11px] leading-none ${active ? "font-bold" : "font-medium"}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const WhatsAppFab: React.FC = () => {
  return (
    <a
      href={CONTACT.whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with SAGEDO on WhatsApp"
      data-testid="mobile-whatsapp-fab"
      className="fixed bottom-20 right-4 z-40 w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg shadow-[#25D366]/35 active:scale-95 transition-transform"
    >
      <WhatsAppIcon className="w-6 h-6 text-white" />
    </a>
  );
};
