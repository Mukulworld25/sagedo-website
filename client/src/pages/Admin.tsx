import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState, useMemo } from "react";
import { Link } from "wouter";
import { Order, Feedback, type WallOfFameEntry } from "@shared/schema";
import {
  ADMIN_ORDER_STATUSES,
  getOrderStatusMeta,
  normalizeOrderStatus,
  type AdminOrderStatus,
} from "@shared/orderWorkflow";
import {
  RefreshCw, CheckCircle2, Clock, Package, Truck, MessageSquare,
  Star, Eye, Plus, ImageIcon, ThumbsUp, ChevronDown, ChevronUp,
  Download, MoreHorizontal, DollarSign, Users, TrendingUp, Phone
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { SeoHead } from "@/components/SeoHead";

// Extended Order type to include joined fields from backend
interface AdminOrder extends Order {
  customerMobile?: string;
}

export default function Admin() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusModalOrder, setStatusModalOrder] = useState<{
    id: string;
    serviceName: string;
    status: AdminOrderStatus;
    note: string;
  } | null>(null);

  // 1. FETCH DATA
  const { data: orders = [], isLoading: ordersLoading } = useQuery<AdminOrder[]>({
    queryKey: ["/api/admin/orders"],
    enabled: isAuthenticated && user?.isAdmin === true,
  });

  const { data: stats } = useQuery<any>({
    queryKey: ["/api/admin/stats"],
    enabled: isAuthenticated && user?.isAdmin === true,
  });

  const { data: feedbacks = [] } = useQuery<Feedback[]>({
    queryKey: ["/api/admin/feedback"],
    enabled: isAuthenticated && user?.isAdmin === true,
  });

  const { data: wallData } = useQuery<{ entries: WallOfFameEntry[] }>({
    queryKey: ["/api/admin/wall-of-fame"],
    enabled: isAuthenticated && user?.isAdmin === true,
  });

  const { data: funnelSummary } = useQuery<{
    minGroupVisitors: number;
    totals: {
      brunoOpened: number;
      draftStarted: number;
      draftLeadSubmitted: number;
      orderStarted: number;
      checkoutOpened: number;
    };
    byTrack: Array<{
      key: string;
      label: string;
      hidden: boolean;
      visitors: number | null;
      conversions: number | null;
      conversionRatePct: number | null;
    }>;
    byAgeBand: Array<{
      key: string;
      label: string;
      hidden: boolean;
      visitors: number | null;
      conversions: number | null;
      conversionRatePct: number | null;
    }>;
  }>({
    queryKey: ["/api/admin/funnel"],
    enabled: isAuthenticated && user?.isAdmin === true,
  });

  const [digestStatusMessage, setDigestStatusMessage] = useState<string | null>(null);
  const [digestSending, setDigestSending] = useState(false);

  const handleSendTestDigest = async () => {
    setDigestSending(true);
    setDigestStatusMessage(null);
    try {
      const resp = await fetch("/api/admin/weekly-digest/test", {
        method: "POST",
        credentials: "include",
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.message || "Failed to send test digest");
      }
      setDigestStatusMessage(
        `Test digest completed (email: ${data?.emailSent ? "sent" : "skipped/failed"}, telegram: ${data?.telegramSent ? "sent" : "skipped"})`
      );
    } catch (err: any) {
      setDigestStatusMessage(err?.message || "Failed to send test digest");
    } finally {
      setDigestSending(false);
    }
  };
  const wallEntries = wallData?.entries || [];
  const pendingWallCount = wallEntries.filter((w) => w.status === "pending" && !w.approved).length;

  // 2. MUTATIONS
  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status, note }: { orderId: string; status: string; note?: string }) => {
      await apiRequest("PATCH", `/api/admin/orders/${orderId}`, { status, note });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'order', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: [`/api/orders/${variables.orderId}/activities`] });
      setStatusModalOrder(null);
      toast({ title: "Status Updated", description: "Order status and timeline updated." });
    },
    onError: (error: Error) => {
      toast({ title: "Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const moderateWallMutation = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approve" | "reject" }) => {
      await apiRequest("POST", `/api/admin/wall-of-fame/${id}/${decision}`);
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/wall-of-fame"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wall-of-fame"] });
      toast({
        title: vars.decision === "approve" ? "Review Approved" : "Review Rejected",
        description:
          vars.decision === "approve"
            ? "Entry is now visible on the public Wall of Fame."
            : "Entry has been rejected and stays hidden from public view.",
      });
    },
    onError: (error: Error) => {
      toast({ title: "Moderation Failed", description: error.message, variant: "destructive" });
    },
  });

  // 3. DERIVED STATS (Revenue)
  const revenue = useMemo(() => {
    return orders.reduce((total, order) => total + (order.amountPaid || 0), 0);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (!searchTerm) return orders;
    return orders.filter(o =>
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customerEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.serviceName.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [orders, searchTerm]);

  // 4. HELPERS
  const openWhatsApp = (mobile: string | undefined, orderId: string) => {
    if (!mobile) {
      toast({ title: "No Mobile Number", description: "This user hasn't provided a mobile number.", variant: "destructive" });
      return;
    }
    // Clean number (remove spaces, ensure +91)
    let phone = mobile.replace(/\s+/g, '');
    if (!phone.startsWith('+')) phone = '+91' + phone;

    const text = `Hello! This is regarding your SAGEDO order #${orderId.slice(0, 8)}. We have an update for you.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const API_URL = ''; // Relative path

  // Portfolio Mutations (Kept from original)
  const [portfolioTitle, setPortfolioTitle] = useState("");
  const [portfolioDescription, setPortfolioDescription] = useState("");
  const [portfolioImageUrl, setPortfolioImageUrl] = useState("");

  const postPortfolioMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`${API_URL}/api/admin/gallery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: portfolioTitle,
          description: portfolioDescription,
          imageUrl: portfolioImageUrl || null,
          type: 'work_showcase',
        }),
      });
      if (!response.ok) throw new Error('Failed to post');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/gallery"] });
      setPortfolioTitle(""); setPortfolioDescription(""); setPortfolioImageUrl("");
      toast({ title: "Portfolio Updated!", description: "Work added to portfolio." });
    },
  });

  // AUTH CHECK
  useEffect(() => {
    if (!authLoading && (!isAuthenticated || !user?.isAdmin)) {
      window.location.href = "/login";
    }
  }, [authLoading, isAuthenticated, user]);

  if (authLoading || !isAuthenticated || !user?.isAdmin) return null;

  const statusColors: Record<AdminOrderStatus, string> = {
    received: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    in_progress: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    delivered: "bg-green-500/10 text-green-500 border-green-500/20",
    cancelled: "bg-neutral-500/10 text-neutral-400 border-neutral-500/20",
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <SeoHead
        path="/admin"
        title="Admin Command Center | SAGEDO"
        description="Internal SAGEDO operations workspace for managing client orders and updates."
        noindex
      />
      {/* HEADER */}
      <div className="bg-card border-b pt-24 pb-6 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
            <p className="text-muted-foreground">Manage orders, users, and content from one place.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => queryClient.invalidateQueries()}>
              <RefreshCw className="w-4 h-4 mr-2" /> Refresh
            </Button>
            <Button onClick={() => window.open('/pay', '_blank')}>
              <DollarSign className="w-4 h-4 mr-2" /> Payment Link
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
        {/* KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{revenue.toLocaleString('en-IN')}</div>
              <p className="text-xs text-muted-foreground">+20.1% from last month</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Orders</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orders.filter(o => !['delivered', 'cancelled', 'completed'].includes(o.status)).length}</div>
              <p className="text-xs text-muted-foreground">Requires attention</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalUsers || 0}</div>
              <p className="text-xs text-muted-foreground">+{stats?.todaySignups || 0} today</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Site Visitors</CardTitle>
              <Eye className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalVisitors || 0}</div>
              <p className="text-xs text-muted-foreground">Live tracking active</p>
            </CardContent>
          </Card>
        </div>

        {/* CHARTS & INSIGHTS ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* 1. REVENUE TRENDS (Last 7 Days) */}
          <Card className="col-span-1 lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" /> Revenue Trends (Last 7 Days)
              </CardTitle>
              <CardDescription>Daily income from orders.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-48 flex items-end justify-between gap-2 pt-4">
                {(() => {
                  const last7Days = [...Array(7)].map((_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (6 - i));
                    const dateStr = d.toLocaleDateString();
                    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                    return { dateStr, dayName, amount: 0 };
                  });

                  orders.forEach(o => {
                    if (o.createdAt && o.amountPaid) {
                      const oDate = new Date(o.createdAt).toLocaleDateString();
                      const day = last7Days.find(d => d.dateStr === oDate);
                      if (day) day.amount += o.amountPaid;
                    }
                  });

                  const maxVal = Math.max(...last7Days.map(d => d.amount), 100);

                  return last7Days.map((d, i) => (
                    <div key={i} className="flex flex-col items-center gap-2 flex-1 group">
                      <div
                        className="w-full bg-primary/20 hover:bg-primary/40 rounded-t-md transition-all relative group"
                        style={{ height: `${(d.amount / maxVal) * 100}%` }}
                      >
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity shadow-sm whitespace-nowrap">
                          ₹{d.amount}
                        </div>
                      </div>
                      <span className="text-[10px] text-muted-foreground uppercase">{d.dayName}</span>
                    </div>
                  ));
                })()}
              </div>
            </CardContent>
          </Card>

          {/* 2. TOP SERVICES */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="w-5 h-5 text-yellow-500" /> Top Services
              </CardTitle>
              <CardDescription>Best selling services by order count.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {(() => {
                  const serviceCounts: Record<string, number> = {};
                  orders.forEach(o => {
                    serviceCounts[o.serviceName] = (serviceCounts[o.serviceName] || 0) + 1;
                  });
                  const sorted = Object.entries(serviceCounts)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 5);

                  if (sorted.length === 0) return <p className="text-sm text-muted-foreground">No sales yet.</p>;

                  return sorted.map(([name, count], i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2 truncate">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-muted text-muted-foreground'}`}>
                          {i + 1}
                        </div>
                        <span className="text-sm truncate max-w-[150px]" title={name}>{name}</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {count} sold
                      </Badge>
                    </div>
                  ));
                })()}
              </div>
            </CardContent>
          </Card>
        </div>
        {/* MAIN INTERFACE */}
        <Tabs defaultValue="orders" className="space-y-4">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="wall-of-fame" data-testid="admin-tab-wall-of-fame">
              Wall of Fame{pendingWallCount > 0 ? ` (${pendingWallCount})` : ""}
            </TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="visitors">Live Traffic</TabsTrigger>
            <TabsTrigger value="marketing">Marketing Ops</TabsTrigger>
            <TabsTrigger value="feedback">Feedback</TabsTrigger>
            <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
            <TabsTrigger value="funnel" data-testid="admin-tab-funnel">Funnel &amp; Digest</TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="space-y-4">
            <div className="flex items-center justify-between">
              <Input
                placeholder="Search orders..."
                className="max-w-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <div className="text-sm text-muted-foreground">
                Showing {filteredOrders.length} orders
              </div>
            </div>

            <Card>
              <div className="relative w-full overflow-auto">
                <table className="w-full caption-bottom text-sm text-left">
                  <thead className="[&_tr]:border-b">
                    <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground">Order ID</th>
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground">Customer</th>
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground">Service</th>
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground">Status</th>
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground">Paid</th>
                      <th className="h-12 px-4 align-middle font-medium text-muted-foreground text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="[&_tr:last-child]:border-0">
                    {filteredOrders.map((order) => (
                      <tr key={order.id} className="border-b transition-colors hover:bg-muted/50">
                        <td className="p-4 font-mono">{order.id.slice(0, 8)}</td>
                        <td className="p-4">
                          <div className="font-medium">{order.customerName || "Guest"}</div>
                          <div className="text-xs text-muted-foreground">{order.customerEmail}</div>
                          {order.customerMobile && (
                            <div className="text-xs text-green-600 flex items-center mt-1">
                              <Phone className="w-3 h-3 mr-1" /> {order.customerMobile}
                            </div>
                          )}
                        </td>
                        <td className="p-4">{order.serviceName}</td>
                        <td className="p-4">
                          {(() => {
                            const meta = getOrderStatusMeta(order.status);
                            return (
                              <Badge className={statusColors[meta.key]}>
                                {meta.label}
                              </Badge>
                            );
                          })()}
                        </td>
                        <td className="p-4 font-medium">
                          {order.amountPaid ? `₹${order.amountPaid}` : 'Free'}
                        </td>
                        <td className="p-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0" data-testid={`admin-order-menu-${order.id}`}>
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem asChild>
                                <Link href={`/admin/orders/${order.id}`}>View Details & Checklist</Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  setStatusModalOrder({
                                    id: order.id,
                                    serviceName: order.serviceName,
                                    status: normalizeOrderStatus(order.status),
                                    note: "",
                                  })
                                }
                              >
                                Update Status & Note...
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => navigator.clipboard.writeText(order.id)}>
                                Copy Order ID
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel>Quick Status</DropdownMenuLabel>
                              {ADMIN_ORDER_STATUSES.map((st) => (
                                <DropdownMenuItem
                                  key={st}
                                  onClick={() => updateStatusMutation.mutate({ orderId: order.id, status: st })}
                                >
                                  Mark {getOrderStatusMeta(st).label}
                                </DropdownMenuItem>
                              ))}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => openWhatsApp(order.customerMobile, order.id)}>
                                <MessageSquare className="w-4 h-4 mr-2" /> WhatsApp User
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="wall-of-fame" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Wall of Fame Moderation</CardTitle>
                <CardDescription>
                  New client reviews require manual approval before appearing publicly. Never auto-approved.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {wallEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No Wall of Fame reviews submitted yet.</p>
                ) : (
                  <div className="space-y-4">
                    {wallEntries.map((entry) => {
                      const entryStatus = entry.approved && entry.status === "approved"
                        ? "approved"
                        : entry.status === "rejected"
                          ? "rejected"
                          : "pending";
                      return (
                        <div
                          key={entry.id}
                          data-testid={`admin-wof-row-${entry.id}`}
                          className="border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold">{entry.name}</span>
                              {entry.role && (
                                <span className="text-xs text-muted-foreground">({entry.role})</span>
                              )}
                              <span className="text-xs text-muted-foreground">
                                {entry.business} - {entry.city}
                              </span>
                              <Badge
                                variant="outline"
                                data-testid={`admin-wof-status-${entry.id}`}
                                className={
                                  entryStatus === "approved"
                                    ? "border-emerald-500/40 text-emerald-400"
                                    : entryStatus === "rejected"
                                      ? "border-red-500/40 text-red-400"
                                      : "border-amber-500/40 text-amber-400"
                                }
                              >
                                {entryStatus}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${
                                    i < (entry.rating || 0) ? "text-yellow-500 fill-current" : "text-muted-foreground"
                                  }`}
                                />
                              ))}
                              <span className="text-xs text-muted-foreground ml-2">
                                {new Date(entry.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-sm text-foreground">{entry.shortText}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              variant={entryStatus === "approved" ? "secondary" : "default"}
                              disabled={moderateWallMutation.isPending || entryStatus === "approved"}
                              data-testid={`wof-approve-${entry.id}`}
                              onClick={() => moderateWallMutation.mutate({ id: entry.id, decision: "approve" })}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={moderateWallMutation.isPending || entryStatus === "rejected"}
                              data-testid={`wof-reject-${entry.id}`}
                              onClick={() => moderateWallMutation.mutate({ id: entry.id, decision: "reject" })}
                            >
                              Reject
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Recent Signups</CardTitle>
                <CardDescription>Latest users joined the platform.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats?.recentSignups?.map((u: any) => (
                    <div key={u.id} className="flex items-center justify-between border-b pb-2 last:border-0 hover:bg-muted/30 p-2 rounded transition-colors group">
                      <div className="flex-1 min-w-0 mr-4">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">{u.name || "No Name"}</p>
                          <Badge variant="outline" className="text-[10px] h-4 px-1">{new Date(u.createdAt).toLocaleDateString()}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{u.email}</p>
                        {u.mobileNumber && (
                          <p className="text-xs text-green-600 flex items-center mt-0.5">
                            <Phone className="w-3 h-3 mr-1" /> {u.mobileNumber}
                          </p>
                        )}
                      </div>

                      {/* ACTION BUTTONS */}
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 w-8 p-0 border-green-200 hover:bg-green-50 hover:text-green-600"
                          title="WhatsApp Follow-up"
                          onClick={() => {
                            if (!u.mobileNumber) {
                              toast({ title: "No Number", description: "User hasn't added a phone number.", variant: "destructive" });
                              return;
                            }
                            const phone = u.mobileNumber.replace(/\s+/g, '').replace(/^(\d{10})$/, '+91$1');
                            const text = `Hey ${u.name.split(' ')[0]}! Welcome to SAGEDO. 👋 Just wanted to personally thank you for joining. Have you tried our Resume Scorer yet?`;
                            window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
                          }}
                        >
                          <MessageSquare className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 w-8 p-0"
                          title="Send Email"
                          onClick={() => {
                            const subject = "Quick question about your resume";
                            const body = `Hi ${u.name.split(' ')[0]},\n\nSaw you just joined SAGEDO. Welcome!\n\nI wanted to personally reach out and see if you need any help with your resume or job search strategy?\n\nBest,\nThe SAGEDO Team`;
                            window.location.href = `mailto:${u.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                          }}
                        >
                          <Users className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {(!stats?.recentSignups || stats.recentSignups.length === 0) && (
                    <p className="text-muted-foreground">No users found.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>



          <TabsContent value="visitors">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-500" /> Live Traffic Log
                </CardTitle>
                <CardDescription>Real-time visitor tracking (Last 20).</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-0">
                  <div className="grid grid-cols-12 gap-4 text-xs font-bold text-muted-foreground border-b pb-2 mb-2 px-2">
                    <div className="col-span-3">Time</div>
                    <div className="col-span-6">Page / Path</div>
                    <div className="col-span-3">Device</div>
                  </div>
                  {stats?.recentVisitors?.map((v: any, i: number) => (
                    <div key={i} className="grid grid-cols-12 gap-4 text-sm items-center py-2 px-2 hover:bg-muted/50 rounded transition-colors border-b border-border/40">
                      <div className="col-span-3 text-muted-foreground">
                        {new Date(v.visitedAt).toLocaleTimeString()}
                      </div>
                      <div className="col-span-6 font-mono text-xs truncate text-blue-600 dark:text-blue-400">
                        {v.path}
                      </div>
                      <div className="col-span-3 text-xs text-muted-foreground truncate" title={v.userAgent}>
                        {v.userAgent.includes('Mobile') ? '📱 Mobile' : '💻 Desktop'}
                      </div>
                    </div>
                  ))}
                  {(!stats?.recentVisitors || stats.recentVisitors.length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">No traffic recorded yet.</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="feedback">
            <Card>
              <CardHeader>
                <CardTitle>User Feedback</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {feedbacks.map((f) => (
                    <div key={f.id} className="border p-4 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-4 h-4 ${i < (f.rating || 0) ? "text-yellow-500 fill-current" : "text-muted-foreground"}`} />
                          ))}
                        </div>
                        <span className="text-xs text-muted-foreground">{new Date(f.createdAt!).toLocaleDateString()}</span>
                      </div>
                      <p>{f.message}</p>
                    </div>
                  ))}
                  {feedbacks.length === 0 && <p className="text-muted-foreground">No feedback yet.</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="marketing">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
              {/* 1. SCRIPT FACTORY */}
              <Card className="col-span-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-purple-500" /> Viral Script Factory
                  </CardTitle>
                  <CardDescription>Generate scripts for IG Reels & Shorts.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" className="justify-start" onClick={() => navigator.clipboard.writeText(`Hook: "Stop sending this trash to recruiters!"\n\nShow: Cross out old resume.\n\nVoice: "This Objective is from 2005. Nobody cares. Replace it with a Power Summary. Numbers. Logic. Impact."\n\nShow: Glowing New Resume.\n\nCTA: "Link in bio to fix yours for ₹99."`)}>
                      🔥 The Resume Roast
                    </Button>
                    <Button variant="outline" className="justify-start" onClick={() => navigator.clipboard.writeText(`Hook: "I lied to you. Use this AI tool instead."\n\nBody: "Everyone says use ChatGPT for resumes. Wrong. It makes you sound like a bot. Use SAGEDO. It scanning the job description first."\n\nCTA: "Try it free. Link in bio."`)}>
                      🎭 The "Sisinty" Hook
                    </Button>
                    <Button variant="outline" className="justify-start" onClick={() => navigator.clipboard.writeText(`Hook: "How to double your salary in 2026?"\n\nBody: "It's not hard work. It's Perceived Value. If your resume looks cheap, you are cheap. We fix the look and the logic."\n\nCTA: "Fix it for ₹99. DM me 'FIX'."`)}>
                      💰 The Salary Hack
                    </Button>
                    <Button variant="outline" className="justify-start" onClick={() => navigator.clipboard.writeText(`Hook: "Stop applying on LinkedIn Easy Apply."\n\nBody: "You are competing with 500 people. Instead, fix your resume with SAGEDO, find the hiring manager, and DM them this script..."\n\nCTA: "Read caption for script."`)}>
                      🛑 The "Don't Do This"
                    </Button>
                  </div>
                  <div className="bg-muted p-4 rounded-md text-xs font-mono text-muted-foreground">
                    Target: Founders & Professionals. Format: 9:16 Vertical Video.
                  </div>
                </CardContent>
              </Card>

              {/* 2. AUTOMATION & TEMPLATES */}
              <Card className="col-span-3">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-500" /> Outreach Automation
                  </CardTitle>
                  <CardDescription>One-click copy for cold outreach.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>LinkedIn Cold DM</Label>
                    <div className="flex gap-2">
                      <Input value="Hi [Name], I noticed you're looking for [Role]. We reviewed your profile and found 2 quick fixes to double visibility. Mind if I send them? (No cost)." readOnly className="bg-muted/50" />
                      <Button size="icon" variant="outline" onClick={() => navigator.clipboard.writeText("Hi [Name], I noticed you're looking for [Role]. We reviewed your profile and found 2 quick fixes to double visibility. Mind if I send them? (No cost).")}><Download className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>WhatsApp Follow-up</Label>
                    <div className="flex gap-2">
                      <Input value="Hey! Just checking if you tried the Resume Scorer? It's free and takes 30 seconds: sagedo.in/tool" readOnly className="bg-muted/50" />
                      <Button size="icon" variant="outline" onClick={() => navigator.clipboard.writeText("Hey! Just checking if you tried the Resume Scorer? It's free and takes 30 seconds: sagedo.in/tool")}><Download className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Closing (Urgency)</Label>
                    <div className="flex gap-2">
                      <Input value="Flash Sale ends in 2 hours! Get the full review for ₹99. Link: sagedo.in/pay" readOnly className="bg-muted/50" />
                      <Button size="icon" variant="outline" onClick={() => navigator.clipboard.writeText("Flash Sale ends in 2 hours! Get the full review for ₹99. Link: sagedo.in/pay")}><Download className="w-4 h-4" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="portfolio">
            <Card>
              <CardHeader>
                <CardTitle>Add to Portfolio</CardTitle>
                <CardDescription>Showcase your work on the landing page.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Title</Label>
                  <Input value={portfolioTitle} onChange={e => setPortfolioTitle(e.target.value)} placeholder="Project Name" />
                </div>
                <div className="grid gap-2">
                  <Label>Description</Label>
                  <Textarea value={portfolioDescription} onChange={e => setPortfolioDescription(e.target.value)} placeholder="What did you do?" />
                </div>
                <div className="grid gap-2">
                  <Label>Image URL</Label>
                  <Input value={portfolioImageUrl} onChange={e => setPortfolioImageUrl(e.target.value)} placeholder="https://..." />
                </div>
                <Button onClick={() => postPortfolioMutation.mutate()} disabled={postPortfolioMutation.isPending}>
                  {postPortfolioMutation.isPending ? "Posting..." : "Add to Showcase"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="funnel" className="space-y-4">
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">Weekly Digest</h3>
                    <p className="text-xs text-muted-foreground">
                      Automated every Monday 09:00 IST. Test delivery to ADMIN_EMAIL and Telegram now.
                    </p>
                  </div>
                  <Button
                    type="button"
                    data-testid="admin-send-test-digest-btn"
                    onClick={handleSendTestDigest}
                    disabled={digestSending}
                  >
                    {digestSending ? "Sending..." : "Send test digest"}
                  </Button>
                </div>
                {digestStatusMessage && (
                  <p
                    data-testid="admin-digest-status"
                    className="text-xs rounded-md border px-3 py-2 bg-muted/50"
                  >
                    {digestStatusMessage}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-4">
                <div>
                  <h3 className="text-lg font-bold">Funnel Conversion by Track &amp; Age Group</h3>
                  <p className="text-xs text-muted-foreground">
                    Groups with fewer than {funnelSummary?.minGroupVisitors ?? 20} visitors are hidden for privacy.
                  </p>
                </div>

                {funnelSummary && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                    <div className="p-3 rounded-lg border bg-background">
                      <div className="text-xs text-muted-foreground">Bruno Opened</div>
                      <div className="text-xl font-bold">{funnelSummary.totals.brunoOpened}</div>
                    </div>
                    <div className="p-3 rounded-lg border bg-background">
                      <div className="text-xs text-muted-foreground">Draft Started</div>
                      <div className="text-xl font-bold">{funnelSummary.totals.draftStarted}</div>
                    </div>
                    <div className="p-3 rounded-lg border bg-background">
                      <div className="text-xs text-muted-foreground">Draft Leads</div>
                      <div className="text-xl font-bold">{funnelSummary.totals.draftLeadSubmitted}</div>
                    </div>
                    <div className="p-3 rounded-lg border bg-background">
                      <div className="text-xs text-muted-foreground">Orders Started</div>
                      <div className="text-xl font-bold">{funnelSummary.totals.orderStarted}</div>
                    </div>
                    <div className="p-3 rounded-lg border bg-background">
                      <div className="text-xs text-muted-foreground">Checkout Opened</div>
                      <div className="text-xl font-bold">{funnelSummary.totals.checkoutOpened}</div>
                    </div>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">By Visitor Track</h4>
                    <div className="space-y-2" data-testid="admin-funnel-by-track">
                      {(funnelSummary?.byTrack || []).map((row) => (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                        >
                          <span className="font-medium">{row.label}</span>
                          {row.hidden ? (
                            <span className="text-xs text-muted-foreground">
                              Hidden (&lt; {funnelSummary?.minGroupVisitors ?? 20} visitors)
                            </span>
                          ) : (
                            <span className="text-xs font-mono">
                              {row.conversions}/{row.visitors} ({row.conversionRatePct}%)
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">By Age Group</h4>
                    <div className="space-y-2" data-testid="admin-funnel-by-age">
                      {(funnelSummary?.byAgeBand || []).map((row) => (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                        >
                          <span className="font-medium">{row.label}</span>
                          {row.hidden ? (
                            <span className="text-xs text-muted-foreground">
                              Hidden (&lt; {funnelSummary?.minGroupVisitors ?? 20} visitors)
                            </span>
                          ) : (
                            <span className="text-xs font-mono">
                              {row.conversions}/{row.visitors} ({row.conversionRatePct}%)
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={Boolean(statusModalOrder)} onOpenChange={(open) => !open && setStatusModalOrder(null)}>
          <DialogContent data-testid="admin-status-dialog">
            <DialogHeader>
              <DialogTitle>Update Order Status</DialogTitle>
              <DialogDescription>
                {statusModalOrder?.serviceName} (#{statusModalOrder?.id.slice(0, 8)})
              </DialogDescription>
            </DialogHeader>
            {statusModalOrder && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {ADMIN_ORDER_STATUSES.map((st) => (
                    <Button
                      key={st}
                      type="button"
                      variant={statusModalOrder.status === st ? "default" : "outline"}
                      onClick={() => setStatusModalOrder({ ...statusModalOrder, status: st })}
                    >
                      {getOrderStatusMeta(st).label}
                    </Button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adminModalNote">Optional Note (emailed & added to timeline)</Label>
                  <Textarea
                    id="adminModalNote"
                    rows={3}
                    value={statusModalOrder.note}
                    onChange={(e) => setStatusModalOrder({ ...statusModalOrder, note: e.target.value })}
                    placeholder="Add status details or next steps for the customer..."
                  />
                </div>
                <Button
                  className="w-full"
                  disabled={updateStatusMutation.isPending}
                  onClick={() =>
                    updateStatusMutation.mutate({
                      orderId: statusModalOrder.id,
                      status: statusModalOrder.status,
                      note: statusModalOrder.note.trim() || undefined,
                    })
                  }
                >
                  {updateStatusMutation.isPending ? "Saving..." : "Save Status & Notify Customer"}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div >
  );
}
