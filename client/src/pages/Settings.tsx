import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useState } from "react";
import {
    Sun,
    Moon,
    Monitor,
    Globe,
    Bell,
    Shield,
    User,
    Download,
    Trash2,
    Lock,
    ChevronRight,
    Camera,
    Loader2
} from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { SeoHead } from "@/components/SeoHead";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export default function Settings() {
    const { user, isAuthenticated, logout } = useAuth();
    const { theme, setTheme, resolvedTheme } = useTheme();
    const { language, setLanguage, t } = useLanguage();
    const { toast } = useToast();
    const [, setLocation] = useLocation();

    const [notifications, setNotifications] = useState({
        orderUpdates: true,
        promoEmails: false,
    });

    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUploadingProfilePic, setIsUploadingProfilePic] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingProfilePic(true);
        try {
            const formData = new FormData();
            formData.append('files', file);

            const uploadRes = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
                credentials: 'include'
            });

            if (!uploadRes.ok) throw new Error('Upload failed');
            const { urls } = await uploadRes.json();

            const updateRes = await fetch('/api/user/profile-picture', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ profileImageUrl: urls[0] }),
                credentials: 'include'
            });

            if (!updateRes.ok) throw new Error('Failed to update profile');

            queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
            queryClient.invalidateQueries({ queryKey: ['/api/dashboard/user'] });
            toast({ title: '✅ Profile picture updated!' });
        } catch (err) {
            toast({ title: 'Upload failed', description: 'Please try again', variant: 'destructive' });
        } finally {
            setIsUploadingProfilePic(false);
        }
    };

    const handleDeleteProfilePic = async () => {
        if (!confirm('Remove your profile picture?')) return;
        try {
            const res = await fetch('/api/user/profile-picture', {
                method: 'DELETE',
                credentials: 'include'
            });
            if (!res.ok) throw new Error('Failed to delete');
            queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
            queryClient.invalidateQueries({ queryKey: ['/api/dashboard/user'] });
            toast({ title: '✅ Profile picture removed!' });
        } catch (err) {
            toast({ title: 'Delete failed', variant: 'destructive' });
        }
    };

    // 2FA States
    const [show2FADialog, setShow2FADialog] = useState(false);
    const [qrCodeUrl, setQrCodeUrl] = useState("");
    const [twoFaToken, setTwoFaToken] = useState("");
    const [isTwoFactorEnabled, setIsTwoFactorEnabled] = useState(user?.isTwoFactorEnabled || false);

    const handleSetup2FA = async () => {
        try {
            const response = await fetch("/api/auth/2fa/setup", {
                method: "POST",
                credentials: "include"
            });
            const data = await response.json();
            setQrCodeUrl(data.qrCode);
            setShow2FADialog(true);
        } catch (error) {
            toast({ title: "Error", description: "Failed to setup 2FA", variant: "destructive" });
        }
    };

    const handleVerify2FA = async () => {
        try {
            const response = await fetch("/api/auth/2fa/enable", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token: twoFaToken }),
                credentials: "include"
            });

            if (response.ok) {
                toast({ title: "Success", description: "2FA Enabled Successfully! 🔒" });
                setIsTwoFactorEnabled(true);
                setShow2FADialog(false);
            } else {
                toast({ title: "Error", description: "Invalid Token", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Verification failed", variant: "destructive" });
        }
    };

    const handleDisable2FA = async () => {
        try {
            const response = await fetch("/api/auth/2fa/disable", {
                method: "POST",
                credentials: "include"
            });

            if (response.ok) {
                toast({ title: "Success", description: "2FA Disabled Successfully" });
                setIsTwoFactorEnabled(false);
            } else {
                toast({ title: "Error", description: "Failed to disable 2FA", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to disable 2FA", variant: "destructive" });
        }
    };

    // Redirect if not logged in
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen py-20 px-4">
                <div className="max-w-md mx-auto text-center">
                    <Card className="p-8">
                        <h2 className="text-2xl font-bold mb-4">{t("settings.title")}</h2>
                        <p className="text-muted-foreground mb-6">Please login to access settings.</p>
                        <Button onClick={() => setLocation("/login")}>
                            {t("nav.login")}
                        </Button>
                    </Card>
                </div>
            </div>
        );
    }

    const handleDeleteAccount = async () => {
        if (deleteConfirmText !== "DELETE") return;

        setIsDeleting(true);
        try {
            const response = await fetch("/api/user/delete", {
                method: "DELETE",
                credentials: "include",
            });

            if (response.ok) {
                toast({
                    title: t("common.success"),
                    description: "Your account has been deleted.",
                });
                logout();
                setLocation("/");
            } else {
                throw new Error("Failed to delete account");
            }
        } catch (error) {
            toast({
                title: t("common.error"),
                description: "Failed to delete account. Please try again.",
                variant: "destructive",
            });
        } finally {
            setIsDeleting(false);
            setShowDeleteDialog(false);
        }
    };

    const handleDownloadData = async () => {
        try {
            toast({
                title: "Request Submitted",
                description: "Your data export will be sent to your email within 24 hours.",
            });
        } catch (error) {
            toast({
                title: t("common.error"),
                description: "Failed to request data export.",
                variant: "destructive",
            });
        }
    };

    return (
        <div className="min-h-screen py-20 px-4">
            <SeoHead
                path="/settings"
                title="Account Settings | SAGEDO"
                description="Manage your SAGEDO profile preferences, theme, and notifications."
                noindex
            />
            <div className="max-w-2xl mx-auto space-y-6">
                <h1 className="text-3xl font-bold text-foreground">{t("settings.title")}</h1>

                {/* Appearance Section */}
                <Card className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Sun className="w-5 h-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-semibold">{t("settings.appearance")}</h2>
                    </div>

                    {/* Theme Toggle */}
                    <div className="space-y-4">
                        <Label className="text-base">{t("settings.theme")}</Label>
                        <div className="grid grid-cols-3 gap-3">
                            <Button
                                variant={theme === "light" ? "default" : "outline"}
                                className="flex flex-col items-center gap-2 h-auto py-4"
                                onClick={() => setTheme("light")}
                            >
                                <Sun className="w-5 h-5" />
                                <span className="text-sm">{t("settings.theme.light")}</span>
                            </Button>
                            <Button
                                variant={theme === "dark" ? "default" : "outline"}
                                className="flex flex-col items-center gap-2 h-auto py-4"
                                onClick={() => setTheme("dark")}
                            >
                                <Moon className="w-5 h-5" />
                                <span className="text-sm">{t("settings.theme.dark")}</span>
                            </Button>
                            <Button
                                variant={theme === "system" ? "default" : "outline"}
                                className="flex flex-col items-center gap-2 h-auto py-4"
                                onClick={() => setTheme("system")}
                            >
                                <Monitor className="w-5 h-5" />
                                <span className="text-sm">{t("settings.theme.system")}</span>
                            </Button>
                        </div>
                    </div>
                </Card>

                {/* Language Section */}
                <Card className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Globe className="w-5 h-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-semibold">{t("settings.language")}</h2>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <Button
                            variant={language === "en" ? "default" : "outline"}
                            className="flex items-center justify-center gap-2 h-12"
                            onClick={() => setLanguage("en")}
                        >
                            <span className="text-lg">🇺🇸</span>
                            <span>{t("settings.language.en")}</span>
                        </Button>
                        <Button
                            variant={language === "hi" ? "default" : "outline"}
                            className="flex items-center justify-center gap-2 h-12"
                            onClick={() => setLanguage("hi")}
                        >
                            <span className="text-lg">🇮🇳</span>
                            <span>{t("settings.language.hi")}</span>
                        </Button>
                    </div>
                </Card>

                {/* Notifications Section */}
                <Card className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Bell className="w-5 h-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-semibold">{t("settings.notifications")}</h2>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base">{t("settings.notifications.orders")}</Label>
                                <p className="text-sm text-muted-foreground">Get notified about order status changes</p>
                            </div>
                            <Switch
                                checked={notifications.orderUpdates}
                                onCheckedChange={(checked) =>
                                    setNotifications(prev => ({ ...prev, orderUpdates: checked }))
                                }
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base">{t("settings.notifications.promo")}</Label>
                                <p className="text-sm text-muted-foreground">Receive promotional offers and updates</p>
                            </div>
                            <Switch
                                checked={notifications.promoEmails}
                                onCheckedChange={(checked) =>
                                    setNotifications(prev => ({ ...prev, promoEmails: checked }))
                                }
                            />
                        </div>
                    </div>
                </Card>

                {/* Privacy & Security Section */}
                <Card className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Shield className="w-5 h-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-semibold">{t("settings.privacy")}</h2>
                    </div>

                    <div className="space-y-3">
                        {/* 2FA Toggle */}
                        <div className="flex items-center justify-between p-4 border rounded-lg bg-card mb-4">
                            <div>
                                <h3 className="font-medium">Two-Factor Authentication (2FA)</h3>
                                <p className="text-sm text-muted-foreground">Secure your account with TOTP (Google Auth)</p>
                            </div>
                            {isTwoFactorEnabled ? (
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={handleDisable2FA}
                                >
                                    Disable 2FA
                                </Button>
                            ) : (
                                <Button
                                    variant="default"
                                    size="sm"
                                    onClick={handleSetup2FA}
                                >
                                    Enable 2FA
                                </Button>
                            )}
                        </div>

                        <Button
                            variant="outline"
                            className="w-full justify-between h-14"
                            onClick={() => setLocation("/forgot-password")}
                        >
                            <div className="flex items-center gap-3">
                                <Lock className="w-5 h-5" />
                                <span>{t("settings.privacy.password")}</span>
                            </div>
                            <ChevronRight className="w-5 h-5" />
                        </Button>

                        <Button
                            variant="outline"
                            className="w-full justify-between h-14"
                            onClick={handleDownloadData}
                        >
                            <div className="flex items-center gap-3">
                                <Download className="w-5 h-5" />
                                <span>{t("settings.privacy.download")}</span>
                            </div>
                            <ChevronRight className="w-5 h-5" />
                        </Button>

                        <Button
                            variant="outline"
                            className="w-full justify-between h-14 text-destructive hover:text-destructive border-destructive/30 hover:border-destructive"
                            onClick={() => setShowDeleteDialog(true)}
                        >
                            <div className="flex items-center gap-3">
                                <Trash2 className="w-5 h-5" />
                                <span>{t("settings.privacy.delete")}</span>
                            </div>
                            <ChevronRight className="w-5 h-5" />
                        </Button>
                    </div>
                </Card>

                {/* Account Info Section */}
                <Card className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <User className="w-5 h-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-semibold">{t("settings.account")}</h2>
                    </div>

                    <div className="flex items-center gap-6 mb-8 pb-8 border-b border-border">
                        <div className="relative w-24 h-24 flex-shrink-0">
                            <div className="w-full h-full rounded-full overflow-hidden border-2 border-primary/20 bg-muted flex items-center justify-center">
                                {user?.profileImageUrl ? (
                                    <img src={user.profileImageUrl} alt="Profile" className="w-full h-full object-cover" />
                                ) : (
                                    <User className="w-10 h-10 text-muted-foreground" />
                                )}
                            </div>
                            {isUploadingProfilePic && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full">
                                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                                </div>
                            )}
                        </div>

                        <div className="space-y-3">
                            <div>
                                <h3 className="font-medium text-lg">Profile Picture</h3>
                                <p className="text-sm text-muted-foreground">Upload a new picture or remove the current one.</p>
                            </div>
                            <div className="flex gap-3 flex-wrap">
                                <Button variant="outline" className="relative overflow-hidden cursor-pointer" disabled={isUploadingProfilePic}>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                        onChange={handleFileChange}
                                        disabled={isUploadingProfilePic}
                                    />
                                    <Camera className="w-4 h-4 mr-2" />
                                    Change Picture
                                </Button>
                                {user?.profileImageUrl && (
                                    <Button variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={handleDeleteProfilePic}>
                                        <Trash2 className="w-4 h-4 mr-2" />
                                        Remove
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <Label className="text-sm text-muted-foreground">{t("settings.account.email")}</Label>
                            <p className="text-foreground font-medium">{user?.email || "Not available"}</p>
                        </div>
                    </div>
                </Card>

                {/* Delete Account Dialog */}
                <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle className="text-destructive">Delete Account</DialogTitle>
                            <DialogDescription>
                                This action cannot be undone. This will permanently delete your account and remove all your data.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="py-4">
                            <Label>Type "DELETE" to confirm:</Label>
                            <Input
                                value={deleteConfirmText}
                                onChange={(e) => setDeleteConfirmText(e.target.value)}
                                placeholder="DELETE"
                                className="mt-2"
                            />
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
                                {t("common.cancel")}
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleDeleteAccount}
                                disabled={deleteConfirmText !== "DELETE" || isDeleting}
                            >
                                {isDeleting ? t("common.loading") : t("common.delete")}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>


                {/* 2FA Dialog */}
                <Dialog open={show2FADialog} onOpenChange={setShow2FADialog}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Setup 2FA</DialogTitle>
                            <DialogDescription>
                                Scan this QR code with Google Authenticator or Authy.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col items-center gap-4 py-4">
                            {qrCodeUrl && <img src={qrCodeUrl} alt="2FA QR Code" className="w-48 h-48 rounded-lg border-2 border-primary" />}
                            <div className="w-full">
                                <Label>Enter 6-digit Code</Label>
                                <Input
                                    value={twoFaToken}
                                    onChange={(e) => setTwoFaToken(e.target.value)}
                                    placeholder="123456"
                                    className="text-center text-2xl tracking-widest mt-2"
                                    maxLength={6}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleVerify2FA} className="w-full">Verify & Enable</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
