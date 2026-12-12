import React, { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { queryClient } from "@/lib/queryClient";

interface MobileLoginWallProps {
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
}

const MobileLoginWall: React.FC<MobileLoginWallProps> = ({
  onSuccess,
  title = "Sign in to view your orders",
  subtitle = "Use your SAGEDO email and password to track milestones, pay pending orders, or reorder.",
}) => {
  const { setUser } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.user) {
        throw new Error(data?.message || "Invalid email or password");
      }

      setUser(data.user);
      await queryClient.invalidateQueries({ queryKey: ["/api/dashboard/orders"] });
      onSuccess?.();
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not sign in. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="mobile-login-wall"
      className="rounded-2xl bg-[#0B0F17] border border-white/10 p-5 space-y-4"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-white">{isRegister ? "Create an account" : title}</h2>
        <p className="text-xs text-neutral-400 leading-relaxed">{subtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {isRegister && (
          <div>
            <label htmlFor="login-name" className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Full Name
            </label>
            <input
              id="login-name"
              data-testid="mobile-auth-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rohan Verma"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
            />
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-neutral-300 mb-1.5">
            Email Address
          </label>
          <input
            id="login-email"
            data-testid="mobile-auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@business.in"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-semibold text-neutral-300 mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              data-testid="mobile-auth-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-neutral-400"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          data-testid="mobile-auth-submit"
          className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isRegister ? "Creating account..." : "Signing in..."}</span>
            </>
          ) : (
            <>
              {isRegister ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{isRegister ? "Create Account" : "Sign In"}</span>
            </>
          )}
        </button>
      </form>

      <div className="pt-1 text-center">
        <button
          type="button"
          onClick={() => {
            setIsRegister((prev) => !prev);
            setErrorMsg(null);
          }}
          className="text-xs font-semibold text-neutral-300 hover:text-white underline py-2"
        >
          {isRegister ? "Already have an account? Sign in" : "New to SAGEDO? Create an account"}
        </button>
      </div>
    </div>
  );
};

export default MobileLoginWall;
