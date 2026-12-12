import React, { Suspense, lazy, useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import type { PricingPackage } from "@shared/pricing";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader, BottomNav, WhatsAppFab } from "./mobile-components/Layout";
import type { MobileTab, OrderSheetTarget } from "./mobile-types";

const HomeTab = lazy(() => import("./mobile-pages/HomeTab"));
const BrunoTab = lazy(() => import("./mobile-pages/BrunoTab"));
const OrdersTab = lazy(() => import("./mobile-pages/OrdersTab"));
const ServicesTab = lazy(() => import("./mobile-pages/ServicesTab"));
const MoreTab = lazy(() => import("./mobile-pages/MoreTab"));
const LazyMobileOrderSheet = lazy(() => import("./mobile-components/MobileOrderSheet"));

function TabFallback() {
  return (
    <div className="min-h-[50dvh] flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-red-400" />
    </div>
  );
}

export default function MobileAppEntry() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<MobileTab>("home");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderSheetTarget, setOrderSheetTarget] = useState<OrderSheetTarget | null>(null);
  const [childModalOpen, setChildModalOpen] = useState(false);

  const handleSelectTab = useCallback((tab: MobileTab) => {
    setChildModalOpen(false);
    setSelectedOrderId(null);
    setActiveTab(tab);
  }, []);

  const handleOpenOrder = useCallback((pkg: PricingPackage, initialRequirements?: string) => {
    setChildModalOpen(false);
    setOrderSheetTarget({ pkg, initialRequirements });
  }, []);

  const handleOpenOrderDetail = useCallback((orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveTab("orders");
  }, []);

  const anyModalOpen = Boolean(orderSheetTarget) || childModalOpen;
  const showWhatsAppFab = !anyModalOpen && (activeTab === "home" || activeTab === "more");

  return (
    <div
      className="min-h-screen bg-[#04060A] text-white flex flex-col max-w-md mx-auto relative overflow-x-clip"
      data-testid="mobile-app-shell"
    >
      <AppHeader
        userName={user?.name || user?.email || null}
        onNavigateOrders={() => handleSelectTab("orders")}
      />

      <main className="flex-1">
        <Suspense fallback={<TabFallback />}>
          {activeTab === "home" && (
            <HomeTab
              onOrder={(pkg) => handleOpenOrder(pkg)}
              onNavigate={handleSelectTab}
              onOpenOrderDetail={handleOpenOrderDetail}
            />
          )}
          {activeTab === "bruno" && <BrunoTab onModalChange={setChildModalOpen} />}
          {activeTab === "orders" && (
            <OrdersTab
              selectedOrderId={selectedOrderId}
              onSelectOrderId={setSelectedOrderId}
              onOrderAgain={(pkg, reqs) => handleOpenOrder(pkg, reqs)}
              onModalChange={setChildModalOpen}
            />
          )}
          {activeTab === "services" && (
            <ServicesTab
              onOrder={(pkg) => handleOpenOrder(pkg)}
              onModalChange={setChildModalOpen}
            />
          )}
          {activeTab === "more" && <MoreTab onNavigate={handleSelectTab} />}
        </Suspense>
      </main>

      {showWhatsAppFab && <WhatsAppFab />}

      {!anyModalOpen && (
        <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />
      )}

      {orderSheetTarget && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-red-400" />
            </div>
          }
        >
          <LazyMobileOrderSheet
            pkg={orderSheetTarget.pkg}
            initialRequirements={orderSheetTarget.initialRequirements}
            onClose={() => setOrderSheetTarget(null)}
            onOrderCreated={(order) => {
              if (order?.id) setSelectedOrderId(order.id);
            }}
            onOpenOrders={() => {
              setOrderSheetTarget(null);
              setActiveTab("orders");
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
