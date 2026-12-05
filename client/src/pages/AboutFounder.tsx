import { Helmet } from 'react-helmet-async';

export default function AboutFounder() {
  return (
    <div className="min-h-screen bg-black text-white">
      <Helmet>
        <title>Mukul Dhiman | Founder of SAGEDO Systems Architect</title>
        <meta name="description" content="Meet Mukul Dhiman, aerospace engineer turned systems builder and founder of SAGEDO at Mohali City Centre, Chandigarh Tricity, serving all India." />
        <link rel="canonical" href="https://sagedo.in/about-founder" />
        <meta property="og:title" content="Mukul Dhiman | Founder of SAGEDO Systems Architect" />
        <meta property="og:description" content="Meet Mukul Dhiman, aerospace engineer turned systems builder and founder of SAGEDO at Mohali City Centre, Chandigarh Tricity, serving all India." />
        <meta property="og:url" content="https://sagedo.in/about-founder" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Mukul Dhiman | Founder of SAGEDO Systems Architect" />
        <meta name="twitter:description" content="Meet Mukul Dhiman, aerospace engineer turned systems builder and founder of SAGEDO at Mohali City Centre, Chandigarh Tricity, serving all India." />
      </Helmet>

      <div className="max-w-3xl mx-auto px-6 py-20">
        <div className="mb-10">
          <span className="text-red-500 text-sm font-semibold uppercase tracking-widest">Founder</span>
          <h1 className="text-4xl font-bold mt-3 mb-4">Mukul Dhiman</h1>
          <p className="text-gray-400 text-lg">Founder, SAGEDO &mdash; India's First AI + Human Hybrid Execution Team</p>
        </div>

        <div className="space-y-6 text-gray-300 leading-relaxed">
          <p>
            I am an aerospace engineer who spent 5 years working on high-tolerance precision systems in the aerospace sector. 
            Precision, execution, zero tolerance for failure — that was the culture I came from.
          </p>
          <p>
            I left to build SAGEDO because I kept watching Indian founders with brilliant ideas fail at execution. 
            Not strategy. Not funding. Execution. The daily grind of websites, SEO, automation, 
            and digital presence that nobody wants to do but everyone needs done.
          </p>
          <p>
            SAGEDO is my answer to that problem. AI speed + human quality. 
            Results in 24-48 hours. Startup-friendly pricing.
          </p>
          <p>
            Based at SCO-38, Mohali City Centre (Chandigarh Tricity). Building in public.
          </p>
        </div>

        <div className="mt-12 flex flex-wrap gap-4">
          <a href="https://x.com/dhiman_muk17135" target="_blank" rel="noopener noreferrer"
            className="px-5 py-2 border border-red-500 text-red-500 rounded hover:bg-red-500 hover:text-white transition">
            Twitter / X
          </a>
          <a href="https://github.com/Mukulworld25" target="_blank" rel="noopener noreferrer"
            className="px-5 py-2 border border-gray-600 text-gray-300 rounded hover:bg-gray-800 transition">
            GitHub
          </a>
          <a href="/" 
            className="px-5 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition">
            Visit SAGEDO
          </a>
        </div>
      </div>
    </div>
  );
}
