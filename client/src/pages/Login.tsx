// Redesigned Login page with split layout - Bhindi-style clean design
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Link, useLocation, useSearch } from "wouter";
import { Eye, EyeOff, ArrowRight, Sparkles, Loader2, Github } from "lucide-react";
import { SeoHead } from "@/components/SeoHead";

export default function Login() {
    const [isRegister, setIsRegister] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        name: "",
    });
    const { toast } = useToast();
    const { setUser } = useAuth();
    const [location] = useLocation();
    const search = useSearch();

    // Check URL for register param
    useEffect(() => {
        if (search.includes('register=true')) {
            setIsRegister(true);
        }
    }, [search]);

    // Password strength indicator
    const getPasswordStrength = (password: string) => {
        if (password.length === 0) return { level: 0, text: '', color: '' };
        if (password.length < 6) return { level: 1, text: 'Too short', color: 'bg-red-500' };
        if (password.length < 8) return { level: 2, text: 'Weak', color: 'bg-orange-500' };
        if (password.length < 10) return { level: 3, text: 'Good', color: 'bg-yellow-500' };
        return { level: 4, text: 'Strong', color: 'bg-green-500' };
    };

    const passwordStrength = getPasswordStrength(formData.password);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
            const API_URL = ''; // Same-origin relative /api URL served by Vercel Functions

            const response = await fetch(`${API_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
                credentials: 'include',
            });

            const data = await response.json();

            if (response.ok) {
                setUser(data.user);

                toast({
                    title: isRegister ? '🎉 Welcome to SAGEDO!' : '✅ Welcome back!',
                    description: isRegister ? "You've received FREE AI Templates + 1 Free Service Credit!" : 'Successfully logged in'
                });

                if (data.user.isAdmin) {
                    window.location.href = '/admin';
                } else {
                    window.location.href = '/dashboard';
                }
            } else {
                toast({
                    title: 'Error',
                    description: data.message || 'Login failed',
                    variant: 'destructive'
                });
            }
        } catch (error: any) {
            console.error('Login error:', error);
            toast({
                title: 'Error',
                description: error.message || 'Something went wrong. Please try again.',
                variant: 'destructive'
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex">
            <SeoHead
                path="/login"
                title="Client Portal Login | SAGEDO"
                description="Sign in or create your SAGEDO account to place orders, track milestones, and download deliverables."
                noindex
            />
            {/* Left Side - Form */}
            <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 sm:px-16 lg:px-24 py-12 bg-background">
                {/* Logo */}
                <Link href="/" className="mb-12">
                    <div className="flex items-center gap-2">
                        <img
                            src="/sagedo_logo_pro_clean.png"
                            alt="SAGEDO"
                            className="h-10 w-10 rounded-full object-cover border border-neutral-800 shadow-sm"
                        />
                        <span className="text-2xl font-black">
                            <span className="text-primary">SAGE</span>
                            <span className="text-foreground">DO</span>
                        </span>
                    </div>
                </Link>

                {/* Form Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-foreground mb-2">
                        {isRegister ? 'Sign Up to SAGEDO' : 'Welcome Back'}
                    </h1>
                    <p className="text-muted-foreground">
                        {isRegister
                            ? 'Get FREE AI Templates + 1 Free Service Credit on signup!'
                            : 'Login to access your dashboard'}
                    </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-5">
                    {isRegister && (
                        <div className="space-y-2">
                            <Label htmlFor="name" className="text-sm font-medium">Full Name</Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Enter your full name"
                                required={isRegister}
                                className="h-12 bg-muted/50 border-border/30 focus:border-primary transition-colors"
                            />
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="email" className="text-sm font-medium">Email Address</Label>
                        <Input
                            id="email"
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="Enter your email"
                            required
                            className="h-12 bg-muted/50 border-border/30 focus:border-primary transition-colors"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                        <div className="relative">
                            <Input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                placeholder="Enter your password"
                                required
                                minLength={6}
                                className="h-12 bg-muted/50 border-border/30 focus:border-primary transition-colors pr-12"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            </button>
                        </div>

                        {/* Password Strength Indicator */}
                        {isRegister && formData.password.length > 0 && (
                            <div className="flex items-center gap-2 mt-2">
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4].map((level) => (
                                        <div
                                            key={level}
                                            className={`h-1 w-6 rounded-full transition-colors ${passwordStrength.level >= level ? passwordStrength.color : 'bg-muted'
                                                }`}
                                        />
                                    ))}
                                </div>
                                <span className={`text-xs font-medium ${passwordStrength.level === 4 ? 'text-green-500' :
                                    passwordStrength.level === 3 ? 'text-yellow-500' :
                                        passwordStrength.level === 2 ? 'text-orange-500' : 'text-red-500'
                                    }`}>
                                    {passwordStrength.text}
                                </span>
                            </div>
                        )}

                        {!isRegister && (
                            <div className="text-right">
                                <Link href="/forgot-password" className="text-sm text-primary hover:underline">
                                    Forgot password?
                                </Link>
                            </div>
                        )}
                    </div>

                    <Button
                        type="submit"
                        className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-base transition-all"
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Please wait...
                            </>
                        ) : (
                            <>
                                {isRegister ? 'Continue' : 'Login'}
                                <ArrowRight className="ml-2 h-4 w-4" />
                            </>
                        )}
                    </Button>
                </form>

                <div className="relative my-8">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border/50" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">
                            Or continue with
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <Button variant="outline" className="h-12 bg-muted/30 hover:bg-muted/50 border-border/50" onClick={() => window.location.href = '/api/auth/google'}>
                        <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                            <path
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                fill="#4285F4"
                            />
                            <path
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                fill="#34A853"
                            />
                            <path
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                fill="#FBBC05"
                            />
                            <path
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                fill="#EA4335"
                            />
                        </svg>
                        Google
                    </Button>
                    <Button variant="outline" className="h-12 bg-muted/30 hover:bg-muted/50 border-border/50" onClick={() => window.location.href = '/api/auth/github'}>
                        <Github className="mr-2 h-4 w-4" />
                        GitHub
                    </Button>
                </div>

                {/* Toggle */}
                <p className="mt-8 text-center text-sm text-muted-foreground">
                    {isRegister ? 'Already have an account?' : "Don't have an account?"}
                    <button
                        onClick={() => {
                            setIsRegister(!isRegister);
                            setFormData({ email: '', password: '', name: '' });
                        }}
                        className="ml-2 text-primary font-semibold hover:underline"
                    >
                        {isRegister ? 'Sign in' : 'Register'}
                    </button>
                    {!isRegister && ' or'}
                </p>

                {/* Terms */}
                <p className="mt-8 text-center text-xs text-muted-foreground">
                    By continuing, you agree to our{' '}
                    <a href="/terms-of-service" className="text-primary hover:underline">Terms</a>
                    {' & '}
                    <a href="/privacy-policy" className="text-primary hover:underline">Privacy Policy</a>
                </p>
            </div>

            {/* Right Side - Premium Hero */}
            <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-slate-950 via-slate-900 to-black relative overflow-hidden">
                {/* Animated Background Effects */}
                <div className="absolute inset-0">
                    {/* Large pulsing glow behind logo */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] animate-pulse" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-destructive/15 rounded-full blur-[80px] animate-pulse" style={{ animationDelay: '0.5s' }} />
                </div>

                {/* Subtle grid pattern */}
                <div className="absolute inset-0 opacity-[0.03]" style={{
                    backgroundImage: 'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)',
                    backgroundSize: '60px 60px'
                }} />

                {/* Radial gradient overlay */}
                <div className="absolute inset-0 bg-gradient-radial from-transparent via-transparent to-black/50" />

                {/* Content */}
                <div className="relative z-10 flex flex-col justify-center items-center w-full h-full p-12">
                    {/* Massive Logo with Ring Effects */}
                    <div className="relative mb-10">
                        {/* Outer ring */}
                        <div className="absolute inset-0 w-80 h-80 rounded-full border border-primary/20 animate-spin" style={{ animationDuration: '20s' }} />
                        {/* Middle ring */}
                        <div className="absolute inset-4 w-72 h-72 rounded-full border border-destructive/20 animate-spin" style={{ animationDuration: '15s', animationDirection: 'reverse' }} />
                        {/* Inner glow */}
                        <div className="absolute inset-8 w-64 h-64 rounded-full bg-gradient-to-br from-primary/20 to-destructive/20 blur-xl" />
                        {/* Logo */}
                        <img
                            src="/sagedo_logo_pro_clean.png"
                            alt="SAGEDO"
                            className="relative w-80 h-80 object-contain drop-shadow-[0_0_40px_rgba(244,63,94,0.4)]"
                        />
                    </div>

                    {/* Premium Headline */}
                    <h2 className="text-5xl font-black text-white mb-3 leading-tight tracking-tight">
                        Stop Managing Tasks
                    </h2>
                    <h2 className="text-5xl font-black mb-6 leading-tight tracking-tight">
                        <span className="text-transparent bg-gradient-to-r from-primary via-pink-500 to-destructive bg-clip-text">
                            Start Delegating Them
                        </span>
                    </h2>

                    {/* Tagline */}
                    <p className="text-xl text-slate-400 font-medium max-w-md text-center">
                        We Do Your Daily Grind, You Do Grand Things.
                    </p>

                    {/* Features Row */}
                    <div className="mt-12 flex gap-8">
                        <div className="flex items-center gap-2 text-slate-400">
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm">🎯</div>
                            <span className="text-sm font-medium">Full-Stack Services</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400">
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm">⚡</div>
                            <span className="text-sm font-medium">Fast Delivery</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400">
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm">🤖</div>
                            <span className="text-sm font-medium">AI + Human</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
