import { Link } from "wouter";
import { Home, ArrowRight, Compass, Phone } from "lucide-react";
import { SeoHead } from "@/components/SeoHead";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#04060A] text-white px-4 pt-24 pb-20">
      <SeoHead
        path="/404"
        title="Page Not Found (404) | SAGEDO"
        description="The page you requested could not be found. Return to SAGEDO home or browse services."
        noindex
      />
      <div className="max-w-lg w-full rounded-3xl bg-[#0B0F17] border border-white/10 p-8 sm:p-10 text-center shadow-2xl">
        <p className="text-xs font-mono uppercase tracking-[0.22em] text-amber-400 mb-3">
          404 Error
        </p>
        <h1 className="text-6xl sm:text-7xl font-black text-white tracking-tight mb-4">
          404
        </h1>
        <h2 className="text-xl sm:text-2xl font-bold text-neutral-100 mb-3">
          Page not found
        </h2>
        <p className="text-sm sm:text-base text-neutral-400 leading-relaxed mb-8">
          The page you are looking for moved or does not exist. Jump back to SAGEDO home, explore packages, or book a quick call.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/">
            <div className="h-11 px-5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
              <Home className="w-4 h-4" />
              <span>Go to Home</span>
            </div>
          </Link>
          <Link href="/services">
            <div className="h-11 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
              <Compass className="w-4 h-4" />
              <span>View Services</span>
            </div>
          </Link>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-400">
          <Link href="/free-demo" className="hover:text-white inline-flex items-center gap-1">
            <span>Free 24h Preview</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
          <span aria-hidden="true">•</span>
          <Link href="/orders" className="hover:text-white">
            Start From Rs 499
          </Link>
          <span aria-hidden="true">•</span>
          <Link href="/book-call" className="hover:text-white inline-flex items-center gap-1">
            <Phone className="w-3 h-3" />
            <span>Book a Call</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
