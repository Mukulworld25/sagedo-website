import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Link, useParams, useLocation } from "wouter";
import {
    ArrowLeft,
    User,
    Mail,
    Package,
    Clock,
    FileText,
    Download,
    CheckCircle2,
    Loader2,
    CreditCard,
    Calendar,
    MessageSquare,
    Upload,
    Inbox
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { SeoHead } from "@/components/SeoHead";
import OrderActivityFeed from "@/components/OrderActivityFeed";
import {
    ADMIN_ORDER_STATUSES,
    getOrderStatusMeta,
    getPackageChecklist,
    normalizeOrderStatus,
    type AdminOrderStatus,
} from "@shared/orderWorkflow";

interface OrderDetails {
    id: string;
    userId: string;
    serviceId?: string | null;
    serviceName: string;
    customerEmail: string;
    customerName: string;
    requirements: string;
    fileUrls: string[] | null;
    status: string;
    amountPaid: number;
    paymentId: string;
    paymentStatus: string;
    deliveryPreference: 'platform' | 'email';
    deliveryFileUrls: string[] | null;
    deliveryNotes: string | null;
    adminChecklist?: Record<string, boolean> | null;
    feedbackEmailSentAt?: string | null;
    feedbackReminderSentAt?: string | null;
    createdAt: string;
    updatedAt: string;
    deliveredAt: string | null;
    customer: {
        id: string;
        name: string;
        email: string;
        tokenBalance: number;
        hasGoldenTicket: boolean;
    } | null;
}

export default function OrderDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const { isAuthenticated, user } = useAuth();
    const [, navigate] = useLocation();
    const { toast } = useToast();
    const [deliveryNotes, setDeliveryNotes] = useState("");
    const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus>("received");
    const [statusNote, setStatusNote] = useState("");
    const [deliveryFiles, setDeliveryFiles] = useState<File[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
    const API_URL = ''; // Same-origin relative /api URL served by Vercel Functions

    // Fetch order details
    const { data: order, isLoading, error } = useQuery<OrderDetails>({
        queryKey: ['admin', 'order', id],
        queryFn: async () => {
            const res = await fetch(`${API_URL}/api/admin/orders/${id}`, {
                credentials: 'include'
            });
            if (!res.ok) throw new Error('Failed to fetch order');
            return res.json();
        },
        enabled: !!id && isAuthenticated && user?.isAdmin,
    });

    useEffect(() => {
        if (order) {
            setSelectedStatus(normalizeOrderStatus(order.status));
            setChecklistState((order.adminChecklist && typeof order.adminChecklist === 'object') ? order.adminChecklist : {});
        }
    }, [order]);

    // Update order status mutation
    const updateStatusMutation = useMutation({
        mutationFn: async ({ status, note, deliveryFileUrls }: { status: string; note?: string; deliveryFileUrls?: string[] }) => {
            const res = await fetch(`${API_URL}/api/admin/orders/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ status, note, deliveryNotes: note, deliveryFileUrls })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Failed to update order');
            }
            return res.json();
        },
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] });
            queryClient.invalidateQueries({ queryKey: ['/api/admin/orders'] });
            queryClient.invalidateQueries({ queryKey: [`/api/orders/${id}/activities`] });
            if (variables.note) setStatusNote("");
            toast({
                title: "Order Updated",
                description: `Status saved as ${getOrderStatusMeta(variables.status).label}. Timeline updated.`,
            });
        },
        onError: (err: Error) => {
            toast({
                title: "Error",
                description: err.message || "Failed to update order status.",
                variant: "destructive",
            });
        }
    });

    // Save internal package checklist item per order (never shown to customer)
    const updateChecklistMutation = useMutation({
        mutationFn: async ({ itemId, checked }: { itemId: string; checked: boolean }) => {
            const res = await fetch(`${API_URL}/api/admin/orders/${id}/checklist`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ itemId, checked }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Failed to save checklist item');
            }
            return res.json();
        },
        onSuccess: (data) => {
            if (data?.adminChecklist) {
                setChecklistState(data.adminChecklist);
            }
            queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] });
            queryClient.invalidateQueries({ queryKey: ['/api/admin/orders'] });
        },
        onError: (err: Error, variables) => {
            setChecklistState((prev) => ({ ...prev, [variables.itemId]: !variables.checked }));
            toast({
                title: "Checklist Save Failed",
                description: err.message,
                variant: "destructive",
            });
        },
    });

    // Handle complete delivery - upload files and mark as delivered
    const handleDeliver = async () => {
        if (deliveryFiles.length === 0) {
            toast({
                title: "No Files Selected",
                description: "Please select at least one file to deliver.",
                variant: "destructive",
            });
            return;
        }

        setIsUploading(true);
        try {
            // Step 1: Upload files to Supabase
            const formData = new FormData();
            deliveryFiles.forEach(file => {
                formData.append('files', file);
            });

            const uploadRes = await fetch(`${API_URL}/api/upload`, {
                method: 'POST',
                credentials: 'include',
                body: formData
            });

            if (!uploadRes.ok) {
                throw new Error('Failed to upload files');
            }

            const { urls } = await uploadRes.json();

            // Step 2: Update order with files and mark as delivered
            await updateStatusMutation.mutateAsync({
                status: 'delivered',
                note: deliveryNotes,
                deliveryFileUrls: urls
            });

            toast({
                title: "🎉 Order Delivered!",
                description: order?.deliveryPreference === 'email'
                    ? "Customer will receive email with download links."
                    : "Customer can now download from their dashboard.",
            });

            setDeliveryFiles([]);
            setDeliveryNotes('');
        } catch (error) {
            console.error('Delivery error:', error);
            toast({
                title: "Delivery Failed",
                description: "Failed to deliver order. Please try again.",
                variant: "destructive",
            });
        } finally {
            setIsUploading(false);
        }
    };

    // Check auth
    if (!isAuthenticated || !user?.isAdmin) {
        return (
            <div className="min-h-screen pt-24 flex items-center justify-center">
                <Card className="glass p-8 text-center">
                    <p className="text-xl text-foreground mb-4">Access Denied</p>
                    <Link href="/login">
                        <Button>Login as Admin</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="min-h-screen pt-24 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    if (error || !order) {
        return (
            <div className="min-h-screen pt-24 flex items-center justify-center">
                <Card className="glass p-8 text-center">
                    <p className="text-xl text-foreground mb-4">Order not found</p>
                    <Link href="/admin">
                        <Button>Back to Dashboard</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    const getStatusColor = (status: string) => {
        switch (normalizeOrderStatus(status)) {
            case 'received': return 'bg-amber-600';
            case 'in_progress': return 'bg-blue-600';
            case 'delivered': return 'bg-emerald-600';
            case 'cancelled': return 'bg-neutral-600';
        }
    };

    const checklistItems = getPackageChecklist(order.serviceId);
    const completedChecklistCount = checklistItems.filter((item) => Boolean(checklistState[item.id])).length;
    const statusMeta = getOrderStatusMeta(order.status);

    const handleChecklistToggle = (itemId: string, checked: boolean) => {
        setChecklistState((prev) => ({ ...prev, [itemId]: checked }));
        updateChecklistMutation.mutate({ itemId, checked });
    };

    return (
        <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8">
            <SeoHead
                path="/admin/orders"
                title="Order Workspace | SAGEDO"
                description="Manage delivery files, requirements, and order milestones on SAGEDO."
                noindex
            />
            <div className="max-w-4xl mx-auto">
                {/* Back Button */}
                <Link href="/admin">
                    <Button variant="ghost" className="mb-6">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Button>
                </Link>

                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-3xl font-black text-foreground">Order Details</h1>
                        <p className="text-muted-foreground">Order ID: {order.id.slice(0, 8)}...</p>
                    </div>
                    <Badge className={`${getStatusColor(order.status)} text-white px-4 py-2`} data-testid="admin-order-status-badge">
                        {statusMeta.label.toUpperCase()}
                    </Badge>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Order Info */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Service Info */}
                        <Card className="glass p-6">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Package className="w-5 h-5 text-primary" />
                                Service Details
                            </h2>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Service</span>
                                    <span className="font-medium text-foreground">{order.serviceName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Amount</span>
                                    <span className="font-bold text-primary">₹{order.amountPaid}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Payment Status</span>
                                    <Badge variant={order.paymentStatus === 'paid' ? 'default' : 'secondary'}>
                                        {order.paymentStatus}
                                    </Badge>
                                </div>
                                {order.paymentId && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Payment ID</span>
                                        <span className="text-xs font-mono text-foreground">{order.paymentId}</span>
                                    </div>
                                )}
                            </div>
                        </Card>

                        {/* Customer Requirements */}
                        <Card className="glass p-6">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <FileText className="w-5 h-5 text-primary" />
                                Customer Requirements
                            </h2>
                            <div className="bg-card/50 p-4 rounded-lg border border-border/30">
                                {order.requirements ? (
                                    <p className="text-foreground whitespace-pre-wrap">{order.requirements}</p>
                                ) : (
                                    <p className="text-muted-foreground italic">No requirements provided</p>
                                )}
                            </div>
                        </Card>

                        {/* Uploaded Files */}
                        <Card className="glass p-6">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Download className="w-5 h-5 text-primary" />
                                Uploaded Files
                            </h2>
                            {order.fileUrls && order.fileUrls.length > 0 ? (
                                <div className="space-y-2">
                                    {order.fileUrls.map((url, index) => (
                                        <a
                                            key={index}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 p-3 bg-card/50 rounded-lg border border-border/30 hover:border-primary/50 transition-colors"
                                        >
                                            <Download className="w-4 h-4 text-primary" />
                                            <span className="text-foreground">File {index + 1}</span>
                                            <span className="text-xs text-muted-foreground ml-auto">Click to download</span>
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-muted-foreground italic">No files uploaded</p>
                            )}
                        </Card>

                        {/* Customer's Delivery Preference */}
                        <Card className="glass p-6 border-2 border-primary/30">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Inbox className="w-5 h-5 text-primary" />
                                Customer's Delivery Preference
                            </h2>
                            <div className={`p-4 rounded-lg flex items-center gap-3 ${order.deliveryPreference === 'email'
                                ? 'bg-blue-500/10 border border-blue-500/30'
                                : 'bg-green-500/10 border border-green-500/30'
                                }`}>
                                {order.deliveryPreference === 'email' ? (
                                    <>
                                        <Mail className="w-5 h-5 text-blue-500" />
                                        <div>
                                            <p className="font-medium text-foreground">Email Delivery</p>
                                            <p className="text-xs text-muted-foreground">Customer wants delivery via email</p>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <Package className="w-5 h-5 text-green-500" />
                                        <div>
                                            <p className="font-medium text-foreground">Platform Delivery</p>
                                            <p className="text-xs text-muted-foreground">Customer will download from dashboard</p>
                                        </div>
                                    </>
                                )}
                            </div>
                        </Card>

                        {/* Deliver Files - Admin Upload */}
                        <Card className="glass p-6 border-2 border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-orange-500/5">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Upload className="w-5 h-5 text-amber-500" />
                                Deliver Files
                            </h2>

                            {/* Already delivered files */}
                            {order.deliveryFileUrls && order.deliveryFileUrls.length > 0 && (
                                <div className="mb-4 space-y-2">
                                    <p className="text-sm text-green-500 font-medium">✓ Delivered Files:</p>
                                    {order.deliveryFileUrls.map((url, index) => (
                                        <a
                                            key={index}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 p-2 bg-green-500/10 rounded-lg text-sm"
                                        >
                                            <Download className="w-4 h-4 text-green-500" />
                                            <span>Delivery File {index + 1}</span>
                                        </a>
                                    ))}
                                </div>
                            )}

                            {/* Upload new files */}
                            {order.status !== 'delivered' && (
                                <div className="space-y-4">
                                    <div className="border-2 border-dashed border-amber-500/30 rounded-lg p-6 text-center hover:border-amber-500/50 transition-colors">
                                        <input
                                            id="deliveryFiles"
                                            type="file"
                                            multiple
                                            onChange={(e) => setDeliveryFiles(Array.from(e.target.files || []))}
                                            className="hidden"
                                        />
                                        <label htmlFor="deliveryFiles" className="cursor-pointer flex flex-col items-center gap-2">
                                            <Upload className="w-8 h-8 text-amber-500" />
                                            <p className="text-foreground font-medium">Upload Delivery Files</p>
                                            <p className="text-xs text-muted-foreground">PDF, DOC, ZIP, Images</p>
                                        </label>
                                    </div>

                                    {deliveryFiles.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-sm font-medium text-foreground">Selected: {deliveryFiles.length} file(s)</p>
                                            {deliveryFiles.map((file, i) => (
                                                <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                                                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                                                    {file.name}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Delivery Notes */}
                                    <div className="space-y-2">
                                        <Label htmlFor="adminDeliveryNotes">Delivery Notes (optional)</Label>
                                        <Textarea
                                            id="adminDeliveryNotes"
                                            value={deliveryNotes}
                                            onChange={(e) => setDeliveryNotes(e.target.value)}
                                            placeholder="Add any notes for the customer..."
                                            className="glass"
                                            rows={2}
                                        />
                                    </div>

                                    <p className="text-xs text-muted-foreground">
                                        Files will be {order.deliveryPreference === 'email' ? 'emailed to customer' : 'available in customer dashboard'}
                                    </p>

                                    {/* Deliver Now Button */}
                                    <Button
                                        onClick={handleDeliver}
                                        disabled={deliveryFiles.length === 0 || isUploading}
                                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white text-lg py-6"
                                    >
                                        {isUploading ? (
                                            <>
                                                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                                Uploading & Delivering...
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle2 className="w-5 h-5 mr-2" />
                                                Deliver Now
                                            </>
                                        )}
                                    </Button>
                                </div>
                            )}
                        </Card>

                        {/* Internal Package Delivery Checklist (Admin only, never customer-visible) */}
                        <Card className="glass p-6 border-2 border-blue-500/30" data-testid="admin-checklist-card">
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <h2 className="text-lg font-bold flex items-center gap-2">
                                    <CheckCircle2 className="w-5 h-5 text-blue-400" />
                                    Internal Delivery Checklist
                                </h2>
                                <Badge variant="secondary" className="text-xs">
                                    {completedChecklistCount}/{checklistItems.length} done
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mb-4">
                                Internal operations guide only (never visible to customers).
                            </p>
                            <div className="space-y-2.5">
                                {checklistItems.map((item) => {
                                    const checked = Boolean(checklistState[item.id]);
                                    return (
                                        <label
                                            key={item.id}
                                            data-testid={`checklist-item-${item.id}`}
                                            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                                checked
                                                    ? 'bg-emerald-500/10 border-emerald-500/30'
                                                    : 'bg-card/50 border-border/40 hover:border-border'
                                            }`}
                                        >
                                            <Checkbox
                                                checked={checked}
                                                onCheckedChange={(val) => handleChecklistToggle(item.id, Boolean(val))}
                                                className="mt-0.5"
                                            />
                                            <div className="flex-1 text-sm">
                                                <span className="inline-block text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground mr-2">
                                                    {item.stage}
                                                </span>
                                                <span className={checked ? 'line-through text-muted-foreground' : 'text-foreground'}>
                                                    {item.label}
                                                </span>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </Card>

                        {/* Status Update */}
                        <Card className="glass p-6" data-testid="admin-status-update-card">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 text-primary" />
                                Update Status & Notify Customer
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                                {ADMIN_ORDER_STATUSES.map((st) => {
                                    const meta = getOrderStatusMeta(st);
                                    const active = selectedStatus === st;
                                    return (
                                        <Button
                                            key={st}
                                            type="button"
                                            variant={active ? "default" : "outline"}
                                            data-testid={`admin-status-opt-${st}`}
                                            onClick={() => setSelectedStatus(st)}
                                            className="w-full text-xs sm:text-sm"
                                        >
                                            {meta.label}
                                        </Button>
                                    );
                                })}
                            </div>

                            <div className="space-y-2 mb-4">
                                <Label htmlFor="statusNote">Customer-visible note (optional)</Label>
                                <Textarea
                                    id="statusNote"
                                    data-testid="admin-status-note"
                                    value={statusNote}
                                    onChange={(e) => setStatusNote(e.target.value)}
                                    placeholder="Explain what changed, links/proof summary, or next step..."
                                    className="glass"
                                    rows={3}
                                />
                            </div>

                            <Button
                                type="button"
                                data-testid="admin-update-status-btn"
                                onClick={() =>
                                    updateStatusMutation.mutate({
                                        status: selectedStatus,
                                        note: statusNote.trim() || undefined,
                                    })
                                }
                                disabled={updateStatusMutation.isPending}
                                className="w-full bg-gradient-to-r from-primary to-destructive"
                            >
                                {updateStatusMutation.isPending ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                ) : null}
                                Save Status ({getOrderStatusMeta(selectedStatus).label})
                            </Button>

                            {(order.feedbackEmailSentAt || order.feedbackReminderSentAt) && (
                                <div className="mt-4 pt-3 border-t border-border/30 text-xs text-muted-foreground space-y-1">
                                    {order.feedbackEmailSentAt && (
                                        <p>Feedback email sent: {new Date(order.feedbackEmailSentAt).toLocaleString()}</p>
                                    )}
                                    {order.feedbackReminderSentAt && (
                                        <p>Feedback 3-day reminder sent: {new Date(order.feedbackReminderSentAt).toLocaleString()}</p>
                                    )}
                                </div>
                            )}

                            {order.deliveryNotes && (
                                <div className="mt-4 bg-green-500/10 p-4 rounded-lg border border-green-500/30">
                                    <p className="text-sm font-medium text-green-500 mb-1">Latest Delivery Note:</p>
                                    <p className="text-foreground text-sm whitespace-pre-wrap">{order.deliveryNotes}</p>
                                </div>
                            )}
                        </Card>
                    </div>

                    {/* Right Column - Customer Info & Timeline */}
                    <div className="space-y-6">
                        {/* Customer Info */}
                        <Card className="glass p-6">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <User className="w-5 h-5 text-primary" />
                                Customer
                            </h2>
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <User className="w-4 h-4 text-muted-foreground" />
                                    <span className="text-foreground">{order.customerName || order.customer?.name || 'N/A'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-muted-foreground" />
                                    <a
                                        href={`mailto:${order.customerEmail}`}
                                        className="text-primary hover:underline"
                                    >
                                        {order.customerEmail}
                                    </a>
                                </div>
                                {order.customer?.hasGoldenTicket && (
                                    <Badge className="bg-yellow-500 text-white">
                                        Starter Credit Holder
                                    </Badge>
                                )}
                            </div>
                        </Card>

                        {/* Activity Timeline */}
                        <Card className="glass p-6">
                            <OrderActivityFeed orderId={order.id} />
                        </Card>

                        {/* Quick Actions */}
                        <Card className="glass p-6">
                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <MessageSquare className="w-5 h-5 text-primary" />
                                Quick Actions
                            </h2>
                            <div className="space-y-2">
                                <a
                                    href={`mailto:${order.customerEmail}?subject=Regarding your SAGEDO order ${order.id.slice(0, 8)}`}
                                    className="block"
                                >
                                    <Button variant="outline" className="w-full">
                                        <Mail className="w-4 h-4 mr-2" />
                                        Email Customer
                                    </Button>
                                </a>
                                <a
                                    href={`https://wa.me/?text=Hi, regarding your SAGEDO order ${order.id.slice(0, 8)}...`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block"
                                >
                                    <Button variant="outline" className="w-full">
                                        <MessageSquare className="w-4 h-4 mr-2" />
                                        WhatsApp
                                    </Button>
                                </a>
                            </div>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
