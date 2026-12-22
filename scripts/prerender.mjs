/**
 * SAGE DO — Post-build Pre-render Script (v2.0 — Complete Rewrite)
 * 
 * WHY: The site is a React SPA. Google receives an empty index.html with a 
 * spinner for EVERY route. This script generates real HTML for every public 
 * route so Google can index content without executing JavaScript.
 * 
 * HOW: After `vite build`, this script:
 *   1. Reads the built dist/index.html
 *   2. For each route, creates a copy with route-specific:
 *      - <title>, <meta description>, <link canonical>, OG tags
 *      - A <noscript> block with REAL, VISIBLE page content
 *   3. Google reads the noscript content; real users get the React app
 * 
 * Run: node scripts/prerender.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  EXPANDED_CONTENT_BY_PATH,
  MERGE_REDIRECT_PATHS,
  buildVerticalPrerenderRoutes,
  validateExpandedContent,
} from './expandedContent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

// ═══════════════════════════════════════════════════════════════════════════
// ROUTE DEFINITIONS — Every public route with SEO content
// ═══════════════════════════════════════════════════════════════════════════

const routes = [
  // ── HOMEPAGE ─────────────────────────────────────────────────────────
  {
    path: '/',
    title: "SAGEDO (SAGE DO) | AI Business Systems, SEO & CRMs",
    description: "SAGEDO builds websites, Google visibility, WhatsApp bots, and zero-seat CRMs for Indian businesses. Start from Rs 499.",
    content: `
      <h1>Speed of AI. Precision of Humans.</h1>
      <p>AI-POWERED HUMAN INTELLIGENCE TEAM. We build and run the digital solutions your business grows on, from getting found to getting paid.</p>
      <h2>Quick Start Offers</h2>
      <ul>
        <li><strong>SEO Fix (Rs 499):</strong> AI audits your website. A human fixes the top SEO issues and signs off.</li>
        <li><strong>WhatsApp Auto-Reply (Rs 999):</strong> Answers customer messages in seconds, with a human behind it. Go-live depends on WhatsApp business approval and we handle the paperwork.</li>
        <li><strong>Full Visibility Fix (Rs 1,500):</strong> SEO, AEO and GEO audit plus fixes, so people and AI assistants can find you.</li>
      </ul>
      <p>Secure payment by Razorpay. GST invoice. Human-verified by the SAGEDO team.</p>
      <h2>Documented Operational Outcomes</h2>
      <p>42s Quote Speed: Automated 2 AM spec and quote replies. Industrial Precision Forge, Ludhiana.</p>
      <p>3.8% No-Shows: Fast booking and 2-hr WhatsApp reminders. Multispecialty Dental Practice, Mohali.</p>
      <p>Rs 3.6L/Yr Saved: Replaced 20 paid seats with custom CRM. Career Coaching Institute, Chandigarh.</p>
      <p>Top 3 Google Maps: 38 direct inbound calls in Month 1. Retail Showroom, North India.</p>
      <p>Contact: WhatsApp +91 6284925684 | Email hello@sagedo.in | Visit sagedo.in</p>
    `,
  },

  // ── SERVICES ────────────────────────────────────────────────────────
    // ── SERVICES ────────────────────────────────────────────────────────
  {
    path: '/services',
    title: "Services & Pricing Catalog | SAGEDO Business Tech",
    description: "Explore SAGEDO services: Rs 499 to Rs 1,500 micro fixes, LaunchPad packages from Rs 15,000, and Enterprise Sovereign CRMs delivered fast.",
    content: `
      <h1>SAGEDO Commercial Catalog &amp; Services — Speed of AI. Precision of Humans.</h1>
      <p>Precision-engineered digital machines for founders and growing businesses. Interactive functional prototype guaranteed in 48 hours.</p>

      <h2>Track 1: SMB LaunchPad — One-Time Fixed Price Builds</h2>
      <h3>LaunchPad Starter — ₹15,000 (7 Calendar Days)</h3>
      <p>Essential market discovery &amp; digital foundation: 5-Page High-Converting Mobile Web Storefront (Fast by design), Complete SEO, AEO &amp; GEO Setup + Google Maps 3-Pack, 48-Hour Functional Prototype Guarantee to Validate MVP, Professional Brand Logo, Colors &amp; Vector Asset Kit, GST &amp; MSME Udyam Document Filing Assistance, 1-on-1 Direct Strategy Consultation with Mukul, Domain Setup + Professional @yourdomain.com Email.</p>

      <h3>LaunchPad Growth — ₹35,000 (10–12 Calendar Days) — Most Popular</h3>
      <p>Interactive dynamic platform &amp; automated sales engine: Everything in ₹15,000 Starter Tier included + 10+ Page Dynamic Website with Interactive Quoter &amp; Forms, 24/7 WhatsApp API Lead Routing &amp; Instant Alert Webhooks, Integrated Blog &amp; Dynamic CMS for Organic Ranking, Advanced 1-on-1 Systems Architecture Consultation, Sovereign Cloud VPS Setup with 99.9% Uptime SLA.</p>

      <h3>LaunchPad Scale — ₹50,000 (14–18 Calendar Days)</h3>
      <p>Complete sales engine, mini CRM &amp; 90-day sovereign growth: Everything in ₹35,000 Growth Tier included + Custom Sales Dashboard &amp; Mini CRM (Unlimited Seats, Zero User Tax), Omnichannel SMM Setup (Meta Ads, Instagram &amp; Google Unified), 3 Months FREE Continuous SEO / AEO / GEO Optimization, 3 Months FREE Priority Tech Support &amp; Maintenance Retainer, 100% Full Source Code &amp; Self-Hosted Database Handover.</p>

      <h2>Track 2: Enterprise Sovereign Suites — Sovereign Infrastructure</h2>
      <h3>Digital Presence Engine — ₹45,000</h3>
      <p>Sovereign foundation: Full brand asset kit, 5-page fast-by-design webfront, local discoverability, Google Business Profile, and professional email. 14 calendar days.</p>
      <h3>Sovereign Revenue Engine™ — ₹1,50,000</h3>
      <p>Full-stack operational machine: Dynamic multi-page web platform, zero-seat sales pipeline CRM, 24/7 WhatsApp conversational agent, and automated invoicing. 28 calendar days.</p>
      <h3>Enterprise Infrastructure — Starting at ₹3,50,000</h3>
      <p>Bespoke sovereign systems: Cross-platform native mobile apps (Android/iOS), enterprise role-based CRM, Tally Prime ledger bridge, and dedicated growth engineering.</p>

      <h2>Track 3: Combos &amp; Specialized Add-ons — The SAGEDO Showroom</h2>
      <p>Explore our full catalog of 21 models across 4 specialized categories:</p>
      <ul>
        <li><strong>Websites &amp; Storefronts (6 Models):</strong> Factory B2B Catalog, High-Speed D2C Storefront, Clinic Booking Portal, Coaching EdTech Platform, Hyperlocal Retail Menu, Executive Corporate Portfolio.</li>
        <li><strong>Custom SaaS &amp; CRMs (6 Models):</strong> Zero-Seat Custom CRM, 90-Second Factory RFQ Quoter, Multi-Godown Stock Tracker, Clinic EHR Records, Telecalling Lead Engine, B2B Client Portal.</li>
        <li><strong>Automations &amp; Cloud Rails (5 Models):</strong> 24/7 WhatsApp AI Sales Bot, Native Tally Prime Ledger Bridge, Dedicated VPS Server, Omnichannel SMM Lead Sync, Automated Payment &amp; GST Invoicing.</li>
        <li><strong>Brand &amp; Legal Add-ons (4 Models):</strong> Brand Identity Starter Kit, Legal Foundation Bundle, Trademark &amp; IP Shield, Investor Pitch Deck &amp; Financial Model.</li>
      </ul>
      <p>Interactive Design Sample Studio: View 3–5 bespoke visual variations per model and lock in your style on WhatsApp.</p>
      <p>Contact Mukul Dhiman: WhatsApp +91 6284925684 | Email hello@sagedo.in</p>
    `,
  },

  // ── WALL OF FAME ───────────────────────────────────────────────────
  {
    path: '/wall-of-fame',
    title: "Wall of Fame | Verified Client Proof | SAGEDO",
    description: "Read live verified feedback and outcomes submitted by real business owners working with SAGEDO across India. Updated in real time.",
    content: `
      <h1>Wall of Fame</h1>
      <p>Unscripted reviews from business owners who worked with SAGEDO. Every entry is manually approved and shown only with explicit public permission.</p>
      <h2>Real Client Reviews Only</h2>
      <p>We never seed fake testimonials, stock client logos, or invented ratings. Every entry on the SAGEDO Wall of Fame comes directly from a real customer who worked with our Mohali-based engineering and digital setup team, submitted a review through our verification form, granted explicit public permission, and passed a human review check before publishing.</p>
      <h2>How a Client Review Gets Published</h2>
      <p>After SAGEDO delivers a website, SEO fix (Rs 499), Google Business Profile update, WhatsApp auto-reply setup (Rs 999), Full Visibility Fix (Rs 1,500), or custom CRM workflow, the client receives a direct feedback link tied to their completed order. Reviews ask for five plain facts: name, role, business name, city, star rating, and a short summary of what worked and how long delivery took. Nothing goes live automatically, and anyone who prefers privacy keeps their feedback private.</p>
      <h2>Inspect Our Work Before Ordering</h2>
      <p>Because we refuse to pad this page with filler quotes while our verified directory grows, you can judge our work directly before spending money. Try our instant website draft builder at <a href="/build-my-site">/build-my-site</a>, browse transparent INR pricing on <a href="/services">/services</a>, or review our written 90% refund policy within 7 days of delivery at <a href="/refund-policy">/refund-policy</a>.</p>
      <p>Serving local Indian founders, clinics, shops, and service firms remotely from Mohali, Punjab. Have a completed SAGEDO order? <a href="/feedback">Share the first verified review</a>.</p>
    `,
  },

  // ── ABOUT ───────────────────────────────────────────────────────────
  {
    path: '/about',
    title: "About SAGEDO | Speed of AI, Precision Humans",
    description: "Founded by Mukul Dhiman in Mohali, SAGEDO delivers hand-coded websites, WhatsApp AI bots, and custom zero-seat CRMs across India in days.",
    content: `
      <h1>About SAGEDO</h1>
      <p>SAGEDO is a Sovereign AI + Human hybrid execution partner. We combine the speed of artificial intelligence with the precision of senior systems architects to deliver production-grade digital systems.</p>
      <p>With 30+ services across Startup Launch, Marketing, Design, and Engineering categories, we serve visionary founders, high-growth startups, and elite enterprises. Every task is analyzed by AI, verified by humans, and delivered within 24-48 hours.</p>
      <h2>Founder — Mukul Dhiman</h2>
      <p>Senior systems architect and operations leader with deep experience in precision manufacturing and high-tolerance systems. Led 25-person engineering teams; architected 150+ systems and custom software platforms.</p>
      <h2>Our Vision</h2>
      <p>To democratize access to world-class digital services for every Indian founder, executive, and forward-thinking business — making enterprise-quality work available at startup-friendly prices, delivered at AI speed.</p>
      <h2>Our Mission</h2>
      <p>To bridge the execution gap between ideas and reality. We help fast-growth startups and seasoned executives get their most difficult tasks done — faster, cheaper, and better than any alternative.</p>
      <h2>Service Categories</h2>
      <ul>
        <li>Scale Business — Ads, Landing Pages, Funnels</li>
        <li>Startup Launch — Go-to-Market, MVPs, Pitches</li>
        <li>Executive Branding — LinkedIn &amp; Thought Leadership</li>
        <li>AI Automation — Agents, Workflows, Scraping</li>
      </ul>
      <h2>Contact</h2>
      <p>Phone: +91 6284925684 | Email: hello@sagedo.in | WhatsApp: +91 6284925684</p>
      <p>Office: SAGEDO, SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, India. Mon–Sat, 10:00 AM – 7:00 PM IST.</p>
    `,
  },

  // ── CONTACT ─────────────────────────────────────────────────────────
  {
    path: '/contact',
    title: "Contact SAGEDO | WhatsApp, Phone & Mohali HQ",
    description: "Reach SAGEDO on WhatsApp at +91 6284925684 or hello@sagedo.in. Visit SCO-38, Mohali City Centre, Punjab 140306. Replies within 24 hours.",
    content: `
      <h1>Contact SAGEDO</h1>
      <p>Have a question or need help? We're here for you. Reach out and we'll get back to you within 24 hours.</p>
      <h2>Contact Information</h2>
      <ul>
        <li>Email: hello@sagedo.in</li>
        <li>Phone: +91 6284925684</li>
        <li>WhatsApp: +91 6284925684 (Quick responses, available 24/7)</li>
        <li>Address: SAGEDO, SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, India</li>
      </ul>
      <p>We typically respond within 24 hours. For urgent matters, reach out via WhatsApp for faster support.</p>
    `,
  },

  // ── FAQ ──────────────────────────────────────────────────────────────
  {
    path: '/faq',
    title: "Frequently Asked Questions | SAGEDO India FAQ",
    description: "Answers on SAGEDO pricing, 48-hour prototypes, Razorpay billing, custom zero-seat CRMs, code ownership, and 90% refund protection.",
    content: `
      <h1>Frequently Asked Questions — SAGEDO</h1>
      <h2>What is SAGEDO?</h2>
      <p>SAGEDO is a Sovereign AI + Human Hybrid Execution Team. We combine AI speed with senior human systems engineering to deliver fast-by-design websites, zero-seat CRMs, and WhatsApp automations with 100% code ownership.</p>
      <h2>How much does SAGEDO cost?</h2>
      <p>Quick fixes start at ₹499 (SEO Fix), ₹999 (WhatsApp Auto-Reply Setup), and ₹1,500 (Full Visibility Fix). LaunchPad builds are ₹15,000, ₹35,000, and ₹50,000. Enterprise Sovereign Suites are ₹45,000 (Digital Presence Engine), ₹1,50,000 (Sovereign Revenue Engine), and starting at ₹3,50,000 (Enterprise Infrastructure).</p>
      <h2>How fast does SAGEDO deliver?</h2>
      <p>SEO Fix ships in 48 hours and Full Visibility Fix in 72 hours. WhatsApp Auto-Reply go-live depends on Meta approval (draft in 24 hours). LaunchPad builds ship in 7 to 18 calendar days. Digital Presence Engine ships in 14 calendar days, Sovereign Revenue Engine in 28 calendar days, and Enterprise Infrastructure in 45 to 60 calendar days, all backed by our 90% milestone-gated Refund Policy within 7 days of delivery.</p>
      <h2>Who founded SAGEDO?</h2>
      <p>Mukul Dhiman, systems architect and AI founder. He personally oversees every project.</p>
      <h2>Is SAGEDO available in my city?</h2>
      <p>Yes! SAGEDO serves all of India. Based at SCO-38, Mohali City Centre (Chandigarh Tricity), we work with clients across Delhi, Mumbai, Bangalore, Hyderabad, and all other cities via WhatsApp.</p>
      <h2>How much does an AI website cost in India?</h2>
      <p>At SAGEDO, a custom Website Design &amp; Development build starts at ₹10,000, LaunchPad Starter is ₹15,000 (7 calendar days), and Digital Presence Engine is ₹45,000 (14 calendar days), backed by our 90% milestone-gated Refund Policy within 7 days of delivery.</p>
      <h2>What is the best budget CRM setup for Indian small businesses?</h2>
      <p>CRM and revenue automation starts with LaunchPad Scale (₹50,000, 14 to 18 calendar days) or standalone Lead Generation &amp; Custom CRM (₹30,000), and full enterprise CRM suites ship via Sovereign Revenue Engine (₹1,50,000, 28 calendar days).</p>
      <h2>How much does a WhatsApp sales bot cost in India?</h2>
      <p>WhatsApp Auto-Reply Setup starts at ₹999 (go-live depends on Meta approval), and full WhatsApp Automation Bot builds start at ₹8,000.</p>
    `,
  },

  // ── FREE PREVIEW & FREE AUDIT ──────────────────────────────────────
  {
    path: '/free-demo',
    title: "Free 24-Hour Business Preview | SAGEDO",
    description: "Request a free 24-hour preview showing your concept homepage, Google Business draft, and AI search snapshot. Zero payment or obligation.",
    content: `
      <h1>See your business the way Google and AI will show it. Free preview in 24 hours.</h1>
      <p>Tell us about your business. We will send a concept homepage draft, a Google Business Profile draft, and an AI search snapshot directly on WhatsApp within 24 hours. Based in Mohali, serving India remotely with zero payment or obligation.</p>
      <h2>What You Get in Your Concept Preview</h2>
      <ul>
        <li>Concept Homepage Draft: A visual layout preview of what SAGEDO would build for your brand.</li>
        <li>Google Profile Draft: Structure of your business categories, services, and local search listing on Google Maps.</li>
        <li>AI Snapshot: How AI search assistants read your brand name, services, city coverage, and contact phone number.</li>
      </ul>
      <h2>How Your 24-Hour Preview Works and What We Need</h2>
      <p>Share your name, business name, city, WhatsApp number, and any current website or social link. Within 24 hours our Mohali team prepares the preview concept. Optional follow-up build packages start from Rs 499 for an SEO Fix (48 hours), Rs 2,999 for Google Business Profile Setup (48 hours), Rs 10,000 for Custom Website Design (7 to 10 days), and Rs 15,000 for LaunchPad Starter (7 days).</p>
      <h2>Frequently Asked Questions</h2>
      <p><strong>Is the preview really free?</strong> Yes, no credit card or advance fee is requested. A preview is a concept of what we would build and not a ranking guarantee.</p>
      <p><strong>Do we need an existing site?</strong> No, share your city and core service details and we will design a starting layout.</p>
      <p><a href="/free-demo">Request your free 24-hour preview</a> or explore <a href="/services">published INR service pricing</a>.</p>
    `,
  },
  {
    path: '/free-audit',
    title: "Free AI Audit & Business Visibility Check | SAGEDO",
    description: "Get a free AI website, SEO, and Google Business audit in 24 hours. See how it works, what we need, FAQ, and request yours online.",
    content: `
      <h1>Free AI Audit &amp; Business Visibility Check</h1>
      <p>Send us your business details and get a clear, plain-English audit of your website SEO, Google Maps readiness, AI search visibility, and inquiry capture in 24 hours. No automated spam PDF, no upfront payment, and no pushy sales calls.</p>
      <h2>How the Free AI Audit Works</h2>
      <ul>
        <li><strong>1. Technical SEO &amp; Indexing Check:</strong> We check crawlability, page titles, meta descriptions, mobile load behavior, and broken structured data on your site.</li>
        <li><strong>2. Google Maps &amp; AI Assistant Visibility (AEO &amp; GEO):</strong> We inspect how clearly Google Search, Google Business Profile, and AI assistants can read your offers, city coverage, and contact phone number.</li>
        <li><strong>3. 24-Hour WhatsApp Delivery &amp; Action Options:</strong> Within 24 hours, a human engineer in Mohali sends your priority fix checklist so you can apply updates yourself or pick a fixed-price SAGEDO service starting at Rs 499.</li>
      </ul>
      <h2>What We Need from You to Run the Audit</h2>
      <p>To prepare an accurate audit, we only need your name, business name, city, active website URL or Google Maps link (optional if you do not have a website yet), primary goal, and the WhatsApp number where you want the 24-hour summary sent. We never ask for logins or card details for a free audit.</p>
      <h2>Timelines and Optional Paid Next Steps</h2>
      <p>Your initial AI audit and visibility notes are always free and delivered in 24 hours from our Mohali team serving Mumbai, Delhi NCR, Bangalore, Hyderabad, Pune, Chandigarh Tricity, and pan-India remotely. If you later ask SAGEDO to implement fixes, published rates apply: SEO Fix at Rs 499 (48 hours), WhatsApp Auto-Reply Setup at Rs 999 (go-live depends on Meta approval), Full Visibility Fix covering SEO, AEO, and GEO at Rs 1,500 (72 hours), Google Business Profile Setup at Rs 2,999 (48 hours), Custom Website Design at Rs 10,000 (7 to 10 days), and LaunchPad Starter at Rs 15,000 (7 days).</p>
      <h2>Frequently Asked Questions</h2>
      <p><strong>What happens if we do not have a website yet?</strong> Share your city and Google Maps or social link, and we review what buyers see today plus the clearest starting plan.</p>
      <p><strong>Does SAGEDO serve clients outside Mohali?</strong> Yes. We operate out of SCO-38, Mohali City Centre, Punjab, and execute remotely across India via WhatsApp and shared project dashboards.</p>
      <p><a href="/free-audit">Request your Free 24-Hour AI Audit online</a> or view <a href="/services">our full fixed-price catalog</a>.</p>
    `,
  },

  // ── BLOG INDEX ──────────────────────────────────────────────────────
  {
    path: '/blog',
    title: "SAGEDO Blog | AI, Websites & CRM Guides for India",
    description: "Practical case studies, website pricing breakdowns, Google Maps guides, and custom CRM comparisons built for Indian founders and SMEs.",
    content: `
      <h1>SAGEDO Blog — Insights &amp; Case Studies</h1>
      <p>Real stories from the frontlines of AI execution. No fluff. No theory. Just what works for Indian founders.</p>
      <h2><a href="/blog/custom-crm-vs-zoho-zero-seat-decision-indian-msmes">Custom CRM vs. Zoho: The Zero-Per-Seat Decision for Indian MSMEs</a></h2>
      <p>Pillar guide: Zoho costs ₹12 lakh/year at 100 users vs ₹3.6 lakh/year all-in for a SAGEDO custom CRM — full 5-year TCO table, crossover math, and FAQ.</p>
      <h2><a href="/blog/how-i-built-digital-ecosystem-jute-manufacturer-5-days">How I Built a Complete Digital Ecosystem for a Jute Manufacturer in 5 Days</a></h2>
      <p>A rural jute products business had zero online presence. I built their website, brand identity, social media, and Google listing from scratch in 5 days flat.</p>
      <h2><a href="/blog/how-much-website-cost-india-2026">How Much Does a Website Cost in India in 2026? Complete Breakdown</a></h2>
      <p>An honest, no-BS breakdown of what a business website actually costs in India — from free DIY tools to ₹10L agency builds.</p>
      <h2><a href="/blog/5-things-after-gst-registration">5 Things Every Business MUST Do After GST Registration</a></h2>
      <p>1.8 lakh Indians register for GST every month — and most of them stop there. Here are the 5 digital assets every new business needs.</p>
      <h2><a href="/blog/google-business-profile-setup-guide-india">Google Business Profile Setup Guide for Indian Businesses</a></h2>
      <p>Complete step-by-step guide to setting up your Google Business Profile so customers find you on Google Maps.</p>
      <h2><a href="/blog/best-app-development-company-india-2026">Best Affordable App Development Companies in India — 2026 Guide</a></h2>
      <p>Comparing app development options in India — agencies, freelancers, and AI-hybrid teams. Real cost comparisons and timelines.</p>
      <h2><a href="/blog/why-indian-startup-websites-get-zero-google-traffic">Why 96% of Indian Startup Websites Get Zero Traffic from Google</a></h2>
      <p>96% of them have the same 3 problems that guarantee zero Google traffic. Here is the full breakdown.</p>
      <h2><a href="/blog/how-i-fixed-sagedo-visibility-google-chatgpt">How I Fixed My Indian Startup's Invisibility on Google and ChatGPT in 24 Hours</a></h2>
      <p>Over 90% of Indian startups are invisible to AI search engines. Here is exactly what was wrong and how I fixed it.</p>
      <h2><a href="/blog/fixed-1000-user-app-crash-2-hours">How I Fixed a 1000-User App Crash in 2 Hours Using AI</a></h2>
      <p>A startup's mobile app was showing a blank grey screen to every single user. I fixed it in 2 hours.</p>
      <h2><a href="/blog/indian-startups-need-ai-human-execution">Why Indian Startups Need AI + Human Execution (Not Just Freelancers)</a></h2>
      <p>The freelancer model is broken for growing startups. Here's why hybrid AI + human execution teams are the future.</p>
      <h2><a href="/blog/5-signs-business-needs-sagedo">5 Signs Your Business Needs SAGEDO Right Now</a></h2>
      <p>If any of these sound familiar — you're losing money every day you don't fix them.</p>
    `,
  },

  // ── BLOG POSTS (all 10) ────────────────────────────────────────────
  {
    path: '/blog/how-i-built-digital-ecosystem-jute-manufacturer-5-days',
    title: "5-Day Digital Ecosystem Case Study | SAGEDO Blog",
    description: "How SAGEDO built a full digital ecosystem with website, branding, social profiles, and Google Business setup for a rural brand in 5 days.",
    content: `<article><h1>How I Built a Complete Digital Ecosystem for a Jute Manufacturer in 5 Days</h1><p>By Mukul Dhiman | April 4, 2026 | 6 min read</p><p>A rural jute products business had zero online presence. No website. No social media. No Google listing. I built their website, brand identity, social media, and Google listing from scratch in 5 days flat.</p><h2>Day 1: Brand Identity and Strategy</h2><p>Deep-dive call with the founder. Designed complete brand identity: logo, color palette, typography. Created brand guidelines.</p><h2>Day 2-3: Website Development</h2><p>5-page responsive website. Product catalog. Contact form connected to WhatsApp. SEO foundation: meta tags, schema markup, sitemap. Mobile-first design.</p><h2>Day 4: Social Media and Content</h2><p>Instagram business account with 15 ready-to-post content pieces. Facebook business page. 30-day content calendar. WhatsApp Business with auto-replies.</p><h2>Day 5: Google Business Profile and Launch</h2><p>Created and optimized Google Business Profile. Submitted to Search Console. Set up Analytics. Final QA across devices.</p><h2>Results</h2><p>Full website + 3 social platforms + Google listing. Searchable on Google, Instagram, and WhatsApp. Lead capture via WhatsApp forms + Instagram DMs + Google Maps. Total investment: Under ₹20,000 in 5 days.</p><p>Want the same for your business? Visit sagedo.in/free-demo for a free assessment.</p></article>`,
  },
  {
    path: '/blog/how-much-website-cost-india-2026',
    title: "Website Cost in India 2026 Guide | SAGEDO Blog",
    description: "Honest 2026 website pricing guide in India comparing agencies, freelancers, DIY builders, and AI-hybrid delivery so founders avoid overpaying.",
    content: `<article><h1>How Much Does a Website Cost in India in 2026?</h1><p>By Mukul Dhiman | April 1, 2026 | 6 min read</p><h2>Quick Price Comparison</h2><p>DIY (Wix/WordPress): ₹3,000–₹8,000. Freelancer: ₹10,000–₹30,000 (2-4 weeks). Mid-tier Agency: ₹50,000–₹2,00,000 (4-8 weeks). Premium Agency: ₹2,00,000–₹10,00,000+ (2-6 months). AI + Human Hybrid (SAGEDO): ₹15,000–₹35,000 (7-12 days).</p><h2>The SAGEDO Approach</h2><p>Starter Launch (₹15,000): 5-page website + brand identity + SEO basics + domain setup. 7-day delivery. Full Launch (₹35,000): 10+ pages + blog + social + Google Business + CRM + WhatsApp bot. 10-12 days.</p><p>The result is agency-quality work at freelancer prices, delivered in days instead of weeks.</p><p>Get a free quote at sagedo.in/free-demo.</p></article>`,
  },
  {
    path: '/blog/5-things-after-gst-registration',
    title: "5 Digital Steps After GST Setup | SAGEDO Blog",
    description: "Just got GST registered? Set up these 5 essential assets fast: Google Business listing, fast website, email, logo, and WhatsApp setup.",
    content: `<article><h1>5 Things Every Business MUST Do After GST Registration</h1><p>By Mukul Dhiman | April 1, 2026 | 5 min read</p><p>1.8 lakh Indians register for GST every month — and most stop there. Here are the 5 essential digital assets:</p><h2>1. Google Business Profile (URGENT)</h2><p>46% of Google searches have local intent. Free to create. Professional setup by SAGEDO: ₹2,999 (or ₹3,999 with SEO/GEO/AEO).</p><h2>2. Professional Website</h2><p>88% of Indian consumers research online before buying. ₹15,000 with SAGEDO Starter Launch (standalone website ₹10,000).</p><h2>3. Business Email</h2><p>Professional email like hello@yourbusiness.com. ₹1,999 setup.</p><h2>4. Brand Identity</h2><p>Logo and brand colors. ₹4,999 standalone (₹2,999 Brand Starter Combo).</p><h2>5. WhatsApp Business</h2><p>Auto-replies and product catalog. Free app. Custom bot by SAGEDO: ₹8,000.</p><p>SAGEDO's Starter Package (₹15,000) covers ALL 5 in 7 days. Visit sagedo.in.</p></article>`,
  },
  {
    path: '/blog/google-business-profile-setup-guide-india',
    title: "Google Business Profile Setup India | SAGEDO Blog",
    description: "Step-by-step guide to setting up and verifying Google Business Profile in India, including service-area businesses and local ranking tips.",
    content: `<article><h1>Google Business Profile Setup Guide for Indian Businesses</h1><p>By Mukul Dhiman | April 1, 2026 | 7 min read</p><p>If your business doesn't show up on "near me" searches, you're losing 30-40 potential customers daily. Here's the complete setup guide.</p><h2>Steps</h2><p>1. Go to business.google.com. 2. Enter your exact business name. 3. Choose the right category (be specific). 4. Add your location or service area. 5. Add contact information. 6. Verify your business (phone, email, video, or postcard). 7. Optimize your profile.</p><h2>Optimization Tips</h2><p>Write 750-character description. Upload 10+ photos. Set accurate hours. List all services. Post weekly updates. Get 10+ reviews.</p><p>SAGEDO handles the entire process for ₹2,999. Contact us on WhatsApp +91 6284925684.</p></article>`,
  },
  {
    path: '/blog/best-app-development-company-india-2026',
    title: "App Development Cost in India 2026 | SAGEDO Blog",
    description: "Compare mobile app development costs across India in 2026 from top agencies and freelancers to AI-hybrid teams with fixed-scope timelines.",
    content: `<article><h1>Best Affordable App Development Companies in India — 2026 Guide</h1><p>By Mukul Dhiman | April 1, 2026 | 6 min read</p><h2>Cost Comparison</h2><p>Top Agency: ₹5L–50L, 4-8 months. Mid Agency: ₹1L–10L, 2-4 months. Freelancer: ₹20K–3L, 1-3 months. SAGEDO: ₹15K–₹75K, 7-45 days.</p><h2>What to Look For</h2><p>React Native for cross-platform. Check live portfolio on Play Store. Real-time communication via WhatsApp. Fixed pricing. Post-launch support included.</p><p>SAGEDO builds apps using React Native, Next.js, Node.js + PostgreSQL. Web app from ₹15,000, full mobile app ₹75,000. Get your free preview at sagedo.in/free-demo.</p></article>`,
  },
  {
    path: '/blog/why-indian-startup-websites-get-zero-google-traffic',
    title: "Why Startup Sites Get Zero Google Traffic | SAGEDO Blog",
    description: "96% of Indian startup websites have the same 3 problems that guarantee zero Google traffic. Here is the full breakdown and how to fix them.",
    content: `<article><h1>Why 96% of Indian Startup Websites Get Zero Traffic from Google</h1><p>By Mukul Dhiman | March 12, 2026 | 4 min read</p><h2>Problem 1: No Technical SEO Foundation</h2><p>No Search Console, no sitemap, no meta tags. Google cannot index what it cannot find.</p><h2>Problem 2: No External Signals</h2><p>Zero backlinks, no Crunchbase profile, no Wikidata entry. Google has no reason to trust the domain.</p><h2>Problem 3: Content Nobody Searches For</h2><p>Startups write about features and vision. People search for problems. Write about their problems and you show up.</p><p>SAGEDO fixes all three for Indian startups in 48 hours. Visit sagedo.in.</p></article>`,
  },
  {
    path: '/blog/how-i-fixed-sagedo-visibility-google-chatgpt',
    title: "Fixing Google & AI Search Visibility 24h | SAGEDO Blog",
    description: "Over 90% of Indian startups remain invisible to AI search engines. Learn how structured schema and llms.txt fix Google and ChatGPT discovery.",
    content: `<article><h1>How I Fixed My Indian Startup's Invisibility on Google and ChatGPT in 24 Hours</h1><p>By Mukul Dhiman | March 11, 2026 | 5 min read</p><h2>Fix 1: robots.txt Blocking AI Crawlers</h2><p>Updated to explicitly allow GPTBot, PerplexityBot, Googlebot, and all AI crawlers.</p><h2>Fix 2: Created Crunchbase Profile</h2><p>Created in 23 minutes. Growth Prediction score: 88/100.</p><h2>Fix 3: Created Wikidata Entry</h2><p>Created in 18 minutes. Permanent identity in the world's largest open knowledge database.</p><h2>Fix 4: Set Up Google Search Console</h2><p>Submitted sitemap. Google discovered 10 pages within 48 hours.</p><p>Total time: 3 hours of work. Result: SAGEDO now appears in AI chatbot responses and search results.</p></article>`,
  },
  {
    path: '/blog/fixed-1000-user-app-crash-2-hours',
    title: "Fixing a 1000-User App Crash in 2 Hours | SAGEDO Blog",
    description: "A startup mobile app crashed for 1000+ users. The dev team struggled for 10 days. SAGEDO founder Mukul Dhiman fixed it in 2 hours using AI.",
    content: `<article><h1>How I Fixed a 1000-User App Crash in 2 Hours Using AI</h1><p>By Mukul Dhiman | March 1, 2026 | 5 min read</p><p>A startup's mobile app was showing a blank grey screen to 1,000+ users. Dev team debugging for 10 days. Fixed in 2 hours.</p><h2>The Root Cause</h2><p>A stale index.html and broken JavaScript bundle in /public/app/ was overriding the live React app in the WebView.</p><h2>The Fix</h2><p>Deleted stale files, pushed to Vercel, auto-deployed in 3 minutes. 1,000+ users back online instantly.</p><p>This is what SAGEDO does. We execute what your team is stuck on. AI speed. Human precision. Visit sagedo.in.</p></article>`,
  },
  {
    path: '/blog/indian-startups-need-ai-human-execution',
    title: "Why Startups Need AI + Human Execution | SAGEDO Blog",
    description: "Why the freelancer model is broken for Indian startups and how AI + human hybrid execution teams deliver better results, faster, and cheaper.",
    content: `<article><h1>Why Indian Startups Need AI + Human Execution (Not Just Freelancers)</h1><p>By Mukul Dhiman | February 28, 2026 | 7 min read</p><h2>The Freelancer Problem</h2><p>Managing 5 different people, 5 timezones, 5 quality standards. Coordination cost exceeds actual work.</p><h2>The Agency Problem</h2><p>Paying for their overhead. 6-week timelines are a death sentence for startups.</p><h2>The SAGEDO Solution</h2><p>AI speed + Human precision + Indian pricing. Website: 7 days at ₹15K vs agency 6 weeks at ₹50K+. Same quality. WhatsApp support with 5-minute response time.</p></article>`,
  },
  {
    path: '/blog/5-signs-business-needs-sagedo',
    title: "5 Signs Your Business Needs SAGEDO Now | SAGEDO Blog",
    description: "Is your business stuck? Here are 5 warning signs that your execution is broken and how SAGEDO can fix them in 24-48 hours.",
    content: `<article><h1>5 Signs Your Business Needs SAGEDO Right Now</h1><p>By Mukul Dhiman | February 25, 2026 | 4 min read</p><ol><li>You're still "working on" your website after 2+ weeks</li><li>You're spending more time managing freelancers than building</li><li>Your social media looks like an afterthought</li><li>You don't know where your leads come from</li><li>You're doing everything yourself — CEO, designer, writer, tech support</li></ol><p>SAGEDO fixes all of these. Starter Launch ₹15,000. Brand Starter &amp; LinkedIn from ₹2,999. Get a free audit at sagedo.in/free-demo.</p></article>`,
  },

  // ── ALTERNATIVES PAGES ──────────────────────────────────────────────
  {
    path: '/alternatives/agency-alternative',
    title: "SAGEDO vs Digital Agencies in India | Smarter Choice",
    description: "Why pay Rs 50K to 5L for slow agency work? SAGEDO delivers production websites and systems in days at transparent fixed India pricing.",
    content: `<h1>SAGEDO — The Smarter Agency Alternative</h1><p>Traditional agencies charge ₹50K-₹5L and take 4-8 weeks. SAGEDO delivers fixed-milestone execution — live in 7 days instead of 4 to 6 weeks — with AI speed + Human precision.</p>`,
  },
  {
    path: '/alternatives/freelancer-alternative',
    title: "SAGEDO vs Freelancers | Reliable Delivery Guarantee",
    description: "Stop gambling on freelancers. SAGEDO delivers agency-quality work at freelancer prices with guaranteed timelines, WhatsApp support, and AI speed.",
    content: `<h1>SAGEDO — The Reliable Freelancer Alternative</h1><p>Freelancers ghost mid-project, have inconsistent quality, and provide zero post-delivery support. SAGEDO guarantees delivery in 24-48 hours with a dedicated project manager and full support.</p>`,
  },
  {
    path: '/alternatives/diy-ai-alternative',
    title: "SAGEDO vs DIY AI Tools | Managed Execution India",
    description: "Stop losing weeks fighting AI prompts. SAGEDO experts build production websites, content, and automations you own without DIY headaches.",
    content: `<h1>SAGEDO — Expert AI Execution (Not DIY)</h1><p>DIY AI tools have a steep learning curve and produce mediocre results without expertise. SAGEDO's team uses AI professionally — we prompt it right, verify the output, and polish it until it's perfect.</p>`,
  },

  // ── TOOLS ───────────────────────────────────────────────────────────
  {
    path: '/tools/ai-readiness-check',
    title: "Free 60-Second AI Readiness Assessment | SAGEDO",
    description: "Take the free 60-second AI readiness quiz to uncover where automation can save hours, capture leads faster, and cut costs in your business.",
    content: `<h1>AI Readiness Check — Is Your Business Ready for AI?</h1><p>Take this quick assessment to discover how AI can accelerate your business operations, marketing, and customer service. Free tool by SAGEDO.</p>`,
  },

  // ── REFER & PARTNER ─────────────────────────────────────────────────
  {
    path: '/refer',
    title: "Refer a Founder & Earn Rewards | SAGEDO",
    description: "Know a founder who needs SAGEDO? Refer them and earn a referral reward on your next order when they become a client.",
    content: `<h1>SAGEDO Referral Program — Refer &amp; Earn</h1><p>Know a business that needs help going digital? Refer them to SAGEDO and earn rewards when they become clients.</p>`,
  },
  {
    path: '/agency-partner',
    title: "White Label Digital Marketing Agency India | SAGEDO",
    description: "NDA-backed white-label web, SEO, mobile app, and AI automation build partner for agencies in India. Remote Mohali team, fixed INR pricing.",
    content: `
      <h1>We Build It. You Brand It. White Label Agency Partner Program</h1>
      <p>Scale your digital marketing agency with an NDA-protected remote engineering and SEO execution arm based in Mohali, Punjab, serving agencies across Mumbai, Delhi NCR, Bangalore, Hyderabad, Pune, and pan-India. Your end client stays yours at every step.</p>
      <h2>How the White-Label Partnership Works</h2>
      <ul>
        <li><strong>1. NDA and Brief Handover:</strong> Share your client scope via WhatsApp or email after signing our mutual NDA. Tell us the target business type, pages or workflows required, and deadline so we lock a fixed INR build quote upfront.</li>
        <li><strong>2. Fast Remote Execution &amp; Realistic Timelines:</strong> Our Mohali AI + human team delivers SEO fixes (Rs 499) and Google Business Profile setup (Rs 2,999) in 48 hours, Full Visibility Fix in 72 hours, custom business websites (from Rs 10,000) in 7 to 10 days, WhatsApp bots (Rs 8,000) in 5 to 7 days, LaunchPad builds (Rs 15,000 to Rs 50,000) in 7 to 18 days, and cross-platform mobile apps (Rs 75,000) in 21 to 45 days.</li>
        <li><strong>3. Clean White-Label Delivery:</strong> Receive neutral staging links, clean source repositories, and unbranded QA summaries ready to present under your agency brand. Set your own retail pricing while keeping client communication directly inside your agency.</li>
      </ul>
      <h2>White-Label Services We Build for Agencies</h2>
      <ul>
        <li>SEO, AEO &amp; GEO Technical Fixes (Rs 499 to Rs 1,500)</li>
        <li>Google Business Profile Setup &amp; Optimization (Rs 2,999)</li>
        <li>Custom Business Websites &amp; Landing Pages (from Rs 10,000)</li>
        <li>WhatsApp Auto-Reply &amp; Lead Capture Bots (Rs 999 to Rs 8,000)</li>
        <li>Cross-Platform React Native Mobile Apps (Rs 75,000)</li>
        <li>Zero-Seat Custom CRMs &amp; Monthly Maintenance Plans (from Rs 1,499/mo)</li>
      </ul>
      <h2>What We Need from Your Agency to Start</h2>
      <p>We need a short scope summary covering target business niche and deliverables, approved brand assets (logo files, color palette, sample photos), target page copy if already prepared, domain DNS or hosting access at launch time, and one agency point of contact on WhatsApp so staging approvals never stall.</p>
      <h2>Partner Standards and Protection</h2>
      <p>SAGEDO never contacts your end client directly, uses zero public branding across delivered sites or repositories, and backs every milestone build with structured quality verification and our published refund policy before final sign-off.</p>
      <h2>Frequently Asked Questions</h2>
      <p><strong>Does SAGEDO ever contact our end client?</strong> No. We operate strictly behind your agency brand under mutual NDA, using neutral preview URLs and white-label code handovers.</p>
      <p><strong>What turnaround and pricing benchmarks apply?</strong> Micro SEO and Google Business setups complete in 48 to 72 hours, websites complete in 7 to 10 days, and mobile apps take 21 to 45 days using published INR base scopes.</p>
      <p><strong>Where is SAGEDO based?</strong> SCO-38, Mohali City Centre, Aerocity, Punjab, serving India remotely via WhatsApp and shared task tracking.</p>
      <p><a href="https://wa.me/916284925684?text=Hi%20SAGEDO%2C%20I%20run%20an%20agency%20and%20want%20to%20discuss%20white-label%20partnership.">Discuss a White-Label Partnership on WhatsApp</a>.</p>
    `,
  },

  // ── ABOUT FOUNDER ───────────────────────────────────────────────────
  {
    path: '/about-founder',
    title: "Mukul Dhiman | Founder of SAGEDO Systems Architect",
    description: "Meet Mukul Dhiman, aerospace engineer turned systems builder and founder of SAGEDO at Mohali City Centre, Chandigarh Tricity, serving all India.",
    content: `<h1>Mukul Dhiman — Founder &amp; CEO, SAGEDO</h1><p>Systems architect and operations leader with deep experience in precision manufacturing and high-tolerance systems. Founded SAGEDO to bring zero-defect execution precision to Indian businesses with fixed milestone pricing and 100% code ownership.</p>`,
  },

  // ── LEGAL PAGES ─────────────────────────────────────────────────────
  {
    path: '/privacy-policy',
    title: "Privacy Policy | SAGEDO",
    description: "Read the SAGEDO Privacy Policy covering consent-first Microsoft Clarity heatmaps, anonymized Bruno questions, visitor signals, and DPDP Act compliance.",
    content: `<h1>Privacy Policy - SAGEDO</h1><p>Only after you click Accept in our cookie banner does Microsoft Clarity record anonymous clicks and scrolls with all form inputs and the Bruno chat box masked. Common Bruno questions are scrubbed of phone numbers, emails, and names to improve answers. Optional visitor signals tailor examples and tracks, and contact details are saved only with explicit consent.</p>`,
  },
  {
    path: '/terms-of-service',
    title: "Terms of Service | SAGEDO",
    description: "Review SAGEDO Terms of Service covering account rules, digital delivery scopes, intellectual property, and payment terms.",
    content: `<h1>Terms of Service — SAGEDO</h1><p>These terms govern your use of SAGEDO services. By using our platform, you agree to these terms.</p>`,
  },
  {
    path: '/refund-policy',
    title: "Refund, Cancellation & Delivery | SAGEDO",
    description: "SAGEDO refund, cancellation, and delivery policy including our 48-hour prototype guarantee and support process.",
    content: `<h1>Refund, Cancellation &amp; Delivery Policy</h1><p>Quick-fix micro packages (full payment only): SEO Fix in 48 hours, Full Visibility Fix in 72 hours, and WhatsApp Auto-Reply go-live depends on Meta WhatsApp Business verification approval. Larger builds include a 48-hour functional prototype milestone with 7 to 60 calendar day production windows.</p><p>Cancellation before work starts: 100% refund within 1 hour, 50% after 1 hour before prototype starts. After work begins: Milestone-Gated 90% Money-Back Guarantee within 7 days of delivery if an agreed milestone is missed or fails agreed specifications after revisions (10% covers non-recoverable cloud, API, domain, and gateway costs). Review takes 2 to 3 business days; approved refunds are initiated in 3 to 5 business days via Razorpay.</p>`,
  },
  {
    path: '/grievance-officer',
    title: "Grievance Officer Details | SAGEDO",
    description: "Contact the SAGEDO Grievance Officer under the DPDP Act 2023 and IT Act 2000 for rapid complaint resolution.",
    content: `<h1>Grievance Officer | SAGEDO</h1><p>For complaints or grievances, contact our Grievance Officer. Email: hello@sagedo.in. Phone: +91 6284925684.</p>`,
  },

  // ── BOOK A CALL ──────────────────────────────────────────────────
  {
    path: '/book-call',
    title: "Book a Founder Strategy Call | SAGEDO Mohali",
    description: "Talk directly to Mukul Dhiman, founder of SAGEDO. 48-Hour functional prototype milestone backed by our 90% milestone-gated Refund Policy.",
    content: `<h1>Book a Free Strategy Call with the Founder</h1><p>Talk directly to Mukul Dhiman — systems architect and founder of SAGEDO. Get a brutally honest assessment of where your business stands digitally and exactly what to fix first.</p><h2>What You'll Get</h2><ul><li>5-Point Digital Health Check — Website, SEO, Social, Automation, Lead Capture scored honestly</li><li>Custom Execution Roadmap — Exactly what to build first, how long, and what it costs</li><li>Competitor Analysis — Quick scan of your top 3 competitors</li><li>No-BS Pricing — Transparent quote on the spot</li></ul><p>Book your slot now at sagedo.in/book-call or WhatsApp +91 6284925684</p>`,
  },

  // ── CAREERS ───────────────────────────────────────────────────────
  {
    path: '/careers',
    title: "Careers at SAGEDO | AI & Engineering Team",
    description: "Join SAGEDO in AI engineering, full-stack development, growth, video editing, and operations. Remote-first, founder-led execution across India.",
    content: `<h1>Careers at SAGEDO — Build the Future of Execution</h1><p>SAGEDO isn't just another agency. We're building a Sovereign AI + Human hybrid execution engine. If you want to ship real work for real businesses — not sit in meetings — this is your place.</p><h2>Open Positions</h2><ul><li>Senior AI Prompt &amp; Systems Engineer — Full-time / Remote</li><li>Full-Stack Systems Architect (React / Node / Python) — Full-time / Remote</li><li>Conversion Copywriter &amp; Brand Strategist — Full-time / Remote</li><li>Technical SEO &amp; Programmatic Growth Specialist — Full-time / Remote</li><li>Growth Operations &amp; Client Delivery Manager — Full-time / Chandigarh</li><li>Performance Marketing Specialist (Google &amp; Meta Ads) — Full-time / Remote</li></ul><h2>Why Join?</h2><ul><li>Founder-led — Work directly with Mukul, no middle management</li><li>Remote-first — Work from anywhere in India</li><li>Real impact — Every project ships, you see your work live within 48 hours</li></ul><p>Apply at sagedo.in/careers or WhatsApp +91 6284925684</p>`,
  },

  // ── PILLAR: CUSTOM CRM VS ZOHO (Sept 2026) ──────────────────────────
  {
    path: '/blog/custom-crm-vs-zoho-zero-seat-decision-indian-msmes',
    title: 'Custom CRM vs Zoho for Indian MSMEs | SAGEDO Blog',
    description: 'Compare 5-year TCO for Zoho per-seat fees vs a custom zero-seat CRM built by SAGEDO for Rs 2.5L one-time plus flat AMC for growing Indian teams.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "How much does custom CRM development cost in Chandigarh and Mohali?", "acceptedAnswer": {"@type": "Answer", "text": "In the Tri-City market, a production custom CRM with unlimited seats, WhatsApp lead routing, GST/Tally flows, and dashboards costs ₹1,50,000–₹2,50,000 one-time from SAGEDO (delivered in 28 days, source code included). Metro agencies quote ₹8–15 lakh for equivalent scope. Zoho's alternative is roughly ₹12,000/seat/year, ongoing."}},
    {"@type": "Question", "name": "Is Zoho CRM cheaper than a custom-built CRM?", "acceptedAnswer": {"@type": "Answer", "text": "Yes, up to roughly 8–25 users depending on growth. For a business scaling from 25 to 100 users, cumulative Zoho licence spend passes the one-time custom build cost around year 2–3; after the crossover the custom CRM is cheaper every year — about ₹3.6 lakh/year all-in versus ₹12 lakh/year for 100 Zoho seats."}},
    {"@type": "Question", "name": "What does zero per seat mean in CRM pricing?", "acceptedAnswer": {"@type": "Answer", "text": "A zero-per-seat custom CRM carries no per-user licence. Adding users has zero marginal software cost; the only recurring cost is a flat maintenance contract — ₹25,000/month at SAGEDO — covering hosting, security patching, backups, and support, which does not scale with headcount."}},
    {"@type": "Question", "name": "How long does a SAGEDO custom CRM take to build?", "acceptedAnswer": {"@type": "Answer", "text": "SAGEDO's published Sovereign Revenue Engine delivery window is 28 calendar days: discovery and blueprint in days 1–3, the core build sprint in days 4–21, and handover with staff training and a monitored SLA in days 22–28. Full source code and database credentials transfer at handover."}},
    {"@type": "Question", "name": "Do we own our CRM data and code with a custom build?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. The PostgreSQL database and full source code are handed over, and unaided export in documented formats should be a contractual requirement with any vendor. With Zoho, data remains in Zoho's multi-tenant cloud, accessible via APIs and export tools but never self-hosted."}},
    {"@type": "Question", "name": "Can a custom CRM integrate with WhatsApp, Tally, and Razorpay?", "acceptedAnswer": {"@type": "Answer", "text": "Yes — that integration is the core value. SAGEDO builds ship with WhatsApp Business API lead capture and routing, GST-aware Tally handoff, and Razorpay/UPI payment capture as core scope rather than paid add-on modules, which is where per-seat SaaS bills typically expand."}}
  ]
}
</script>`,
    content: `<article>
<h1>Custom CRM vs. Zoho: The Zero-Per-Seat Decision for Indian MSMEs</h1>
<p>By Mukul Dhiman | September 10, 2026 | 10 min read | SAGEDO — SCO-38, Mohali City Centre, serving Chandigarh, Panchkula, and all India.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>At 100 users, Zoho CRM costs ₹12 lakh a year — ₹45 lakh over five years. A SAGEDO custom CRM is ₹2.5 lakh one-time plus ₹25,000/month, or ₹17.5 lakh over five years, with zero per-seat cost. Custom wins after crossover.</p>
<h2>Why per-seat pricing is the wrong unit for a growing business</h2>
<p>Zoho CRM's India list price is roughly ₹1,000/user/month (mid-plan, annual billing, before GST). At 25 users that is ₹3,00,000/year; at 50 users ₹6,00,000/year; at 100 users ₹12,00,000/year. The licence compounds with every headcount you add — and you own nothing at the end.</p>
<h2>Zoho vs SAGEDO: 5-year TCO (25 users scaling to 100)</h2>
<table>
<tr><th>Line item</th><th>Zoho (per-seat SaaS)</th><th>SAGEDO custom CRM (Sovereign Revenue Engine)</th></tr>
<tr><td>Build / setup (Year 0)</td><td>₹1,50,000 partner setup + migration</td><td>₹2,50,000 one-time — 28-day build, unlimited seats</td></tr>
<tr><td>Years 1–2 (25 users)</td><td>₹3,00,000/year licences</td><td>₹3,00,000/year flat AMC</td></tr>
<tr><td>Years 3–5 (100 users)</td><td>₹12,00,000/year licences</td><td>₹3,00,000/year flat AMC</td></tr>
<tr><td><strong>5-year total</strong></td><td><strong>₹43,50,000</strong></td><td><strong>₹17,50,000 (≈60% cheaper)</strong></td></tr>
<tr><td>Cost of the 100th seat</td><td>₹12,000/year, forever</td><td>₹0</td></tr>
<tr><td>Data ownership</td><td>Vendor-hosted, API export only</td><td>Own PostgreSQL + full source code</td></tr>
<tr><td>WhatsApp / Tally / Razorpay</td><td>Paid add-on modules + glue</td><td>Built into the core build</td></tr>
</table>
<h2>The honest crossover point</h2>
<p>Below ~8 users, Zoho is cheaper — stay on it. For a business scaling from 25 to 100 users, cumulative licence spend passes the one-time build cost around year 2–3. After the crossover the custom CRM is cheaper every single year, because 100 Zoho seats cost ₹12 lakh annually while 100 custom seats cost ₹0.</p>
<h2>What a SAGEDO Sovereign Revenue Engine build includes (28-day delivery)</h2>
<p>Custom CRM with unlimited seats and role-based access control; WhatsApp Business API lead capture with routing under 60-second speed-to-lead; GST-aware Tally handoff; Razorpay/UPI payment capture; revenue dashboards with no per-report charges; full source-code and database handover. One-time ₹1,50,000–₹2,50,000 by scope, then a flat ₹25,000/month AMC covering hosting, SSL, security patching, backups, and support. For comparison, metro system-integration agencies typically quote ₹8–15 lakh for equivalent scope with 4–6 month timelines.</p>
<h2>FAQ — Custom CRM vs Zoho for Indian MSMEs</h2>
<p><strong>How much does custom CRM development cost in Chandigarh and Mohali?</strong> ₹1,50,000–₹2,50,000 one-time from SAGEDO (28 days, source code included); ₹8–15 lakh at metro agencies; the Zoho alternative is roughly ₹12,000/seat/year, ongoing.</p>
<p><strong>Is Zoho CRM cheaper than a custom-built CRM?</strong> Yes below roughly 8–25 users. Above the crossover (year 2–3 for a 25→100 user trajectory), the custom CRM is cheaper every year — ₹3.6 lakh/year all-in vs ₹12 lakh/year at 100 seats.</p>
<p><strong>What does zero per seat mean?</strong> No per-user licence at all; the only recurring cost is the flat ₹25,000/month AMC, which does not scale with headcount.</p>
<p><strong>How long does a SAGEDO custom CRM take?</strong> 28 calendar days: discovery (days 1–3), build sprint (days 4–21), handover with training and SLA (days 22–28).</p>
<p><strong>Do we own our data and code?</strong> Yes — PostgreSQL database and full source code are handed over; Zoho data stays in Zoho's multi-tenant cloud.</p>
<p><strong>Can it integrate WhatsApp, Tally, and Razorpay?</strong> Yes — as core scope, not paid add-ons.</p>
    <p>Request the free 72-hour Revenue-Leak Audit at sagedo.in/free-demo or WhatsApp +91 6284925684. Pricing figures are face-value estimates as of September 2026; verify vendor sheets before signing.</p>
</article>`,
  },

  // ── AEO / GEO PILLAR PAGES (September 2026) ────────────────────────
  {
    path: '/ai-automation-agency-india',
    title: 'AI Automation Agency India | Custom Agents | SAGEDO',
    description: 'SAGEDO builds autonomous AI agents, WhatsApp sales bots, and Tally or CRM workflow automation in 14 to 28 days with zero per-seat fees in India.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "What does an AI automation agency in India do?", "acceptedAnswer": {"@type": "Answer", "text": "An AI automation agency audits repetitive operational bottlenecks and develops custom AI systems—like autonomous lead qualification bots, document extractors, and CRM sync engines—that reduce manual work by 70–80%."}},
    {"@type": "Question", "name": "How much does custom AI automation cost in India?", "acceptedAnswer": {"@type": "Answer", "text": "At SAGEDO, standalone automation modules start at ₹15,000–₹45,000, while complete end-to-end operational automation suites (Sovereign Revenue Engine™) range from ₹1,50,000 to ₹2,50,000 with source code handover."}},
    {"@type": "Question", "name": "Will the AI hallucinate or give wrong pricing to my clients?", "acceptedAnswer": {"@type": "Answer", "text": "No. SAGEDO implements deterministic guardrails, structured JSON schema validations, and human-in-the-loop review layers so the AI never quotes unauthorized discounts or fabricated terms."}},
    {"@type": "Question", "name": "How long does implementation take?", "acceptedAnswer": {"@type": "Answer", "text": "Our published delivery window is 14 to 28 calendar days depending on whether you need a single automated workflow or a full operational pipeline."}},
    {"@type": "Question", "name": "Can the AI integrate with our existing ERP or Tally?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. We build bi-directional connectors for Tally Prime, custom SQL databases, Google Sheets, Razorpay, and proprietary legacy systems."}}
  ]
}
</script>`,
    content: `<article>
<h1>AI Automation Agency in India: Autonomous Systems Built for High-Growth MSMEs</h1>
<p>By Mukul Dhiman | September 2026 | 8 min read | SAGEDO — SCO-38, Mohali City Centre, serving Chandigarh, Delhi NCR, Mumbai, Bangalore, and all India.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Indian businesses waste 15–25 hours weekly per employee on manual data entry and follow-ups. SAGEDO builds custom AI agents, WhatsApp bots, and autonomous pipeline workflows in 14–28 days with zero recurring per-user software taxes.</p>
<h2>Why Indian Companies Are Replacing Fragile Zapier Glue With Sovereign AI</h2>
<p>Most Indian enterprises attempting AI automation end up with a brittle maze of no-code tools that break whenever an unformatted message arrives. SAGEDO engineers sovereign, self-hosted AI automation engines with PostgreSQL and human-in-the-loop review guards.</p>
<h2>Zapier / No-Code Tools vs SAGEDO Sovereign Automation</h2>
<table>
<tr><th>Feature</th><th>DIY / No-Code Tools</th><th>SAGEDO Sovereign Automation</th></tr>
<tr><td>Delivery Timeline</td><td>Weeks of trial &amp; error</td><td>14–28 Days Full Handover</td></tr>
<tr><td>Recurring Task Taxes</td><td>₹15,000–₹60,000/mo</td><td>₹0 Per-Task Software Tax</td></tr>
<tr><td>Complex Logic &amp; OCR</td><td>Fails on unstructured PDFs</td><td>Custom Fine-Tuned AI + Human QA</td></tr>
<tr><td>WhatsApp Cloud API</td><td>Third-party markup per msg</td><td>Direct Meta Cloud API Integration</td></tr>
<tr><td>Data Sovereignty</td><td>Overseas multi-tenant cloud</td><td>100% Owned Database &amp; VPS</td></tr>
</table>
<h2>FAQ — AI Automation Agency in India</h2>
<p><strong>What does an AI automation agency in India do?</strong> Audits operational bottlenecks and develops custom AI systems that reduce manual work by 70–80%.</p>
<p><strong>How much does custom AI automation cost in India?</strong> ₹15,000–₹45,000 for standalone modules; ₹1,50,000–₹2,50,000 for complete end-to-end suites.</p>
<p><strong>Will the AI hallucinate?</strong> No. Deterministic schema validation and human review prevent hallucinations.</p>
<p><strong>How long does implementation take?</strong> 14 to 28 calendar days guaranteed.</p>
<p><strong>Can the AI integrate with ERP or Tally?</strong> Yes, native bi-directional sync included.</p>
<p>Claim your free 72-hour Revenue Leak Audit at sagedo.in/free-demo or WhatsApp +91 6284925684.</p>
</article>`
  },

  {
    path: '/b2b-lead-generation-systems',
    title: 'B2B Lead Generation Systems India | CRM | SAGEDO',
    description: 'Scale predictable B2B revenue with fast landing pages, sub-60s WhatsApp lead routing, and owned zero-leakage CRM pipelines built in 14-28 days.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "Why are traditional lead generation agencies failing in B2B?", "acceptedAnswer": {"@type": "Answer", "text": "They focus on raw impression volume rather than conversion mechanics. B2B buyers require instant validation, clear pricing transparency, and immediate WhatsApp communication."}},
    {"@type": "Question", "name": "How quickly can a custom B2B lead system be deployed?", "acceptedAnswer": {"@type": "Answer", "text": "SAGEDO delivers complete inbound systems—including landing pages, interactive calculators, and WhatsApp CRM pipelines—in 14 to 28 calendar days."}},
    {"@type": "Question", "name": "Do you manage our ad spend or just build the system?", "acceptedAnswer": {"@type": "Answer", "text": "We build the foundational conversion infrastructure first, and offer optional recurring Google & Meta B2B ad management retainers starting at ₹19,999/month."}},
    {"@type": "Question", "name": "Can the system filter out spam leads?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. We integrate phone number validation, corporate email verification, and qualification questions that filter low-intent inquiries before they hit your sales team."}},
    {"@type": "Question", "name": "What ROI can we expect?", "acceptedAnswer": {"@type": "Answer", "text": "By cutting lead response time from 4 hours to 45 seconds, our clients typically observe a 40% to 150% increase in qualified sales conversations within 60 days of launch."}}
  ]
}
</script>`,
    content: `<article>
<h1>B2B Lead Generation Systems: Engineering Predictable Revenue Without Agency Retainers</h1>
<p>By Mukul Dhiman | September 2026 | 9 min read | SAGEDO — SCO-38, Mohali City Centre, serving businesses across India.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Cold email spray-and-pray is dead. Modern B2B lead generation in India requires high-intent programmatic landing pages, sub-60-second WhatsApp response mechanics, and zero-leakage CRM routing that turns anonymous traffic into signed purchase orders.</p>
<h2>The Fatal Flaw in Traditional Indian B2B Lead Gen</h2>
<p>Most B2B companies in India pay agencies ₹50,000 to ₹1,50,000 monthly retainers for generic ads with slow WordPress pages. Leads wait 24 to 48 hours for a callback, by which time intent has evaporated. SAGEDO deploys fast-by-design React storefronts with instant WhatsApp webhooks.</p>
<h2>Traditional Lead Agency vs SAGEDO Sovereign Lead System</h2>
<table>
<tr><th>Dimension</th><th>Traditional Lead Agency</th><th>SAGEDO Sovereign Lead System</th></tr>
<tr><td>Speed to Lead</td><td>4 to 24 Hours (Email / Manual call)</td><td>Under 45 Seconds via WhatsApp API</td></tr>
<tr><td>Asset Ownership</td><td>Rented landing pages &amp; locked accounts</td><td>100% Owned Source Code &amp; Assets</td></tr>
<tr><td>Pricing Model</td><td>Monthly retainer forever (₹60k–1.5L/mo)</td><td>One-Time Build + Optional Flat AMC</td></tr>
<tr><td>Conversion Infrastructure</td><td>Generic web form with high drop-off</td><td>Interactive Calculators + WhatsApp Webhook</td></tr>
<tr><td>Lead Qualification</td><td>Junk phone numbers &amp; tire-kickers</td><td>Verified Phone OTP + Pre-Screening</td></tr>
</table>
<h2>FAQ — B2B Lead Generation Systems</h2>
<p><strong>Why are traditional agencies failing?</strong> They prioritize vanity clicks over speed-to-lead and conversion mechanics.</p>
<p><strong>How fast can it launch?</strong> 14 to 28 calendar days for full deployment.</p>
<p><strong>Can we filter spam leads?</strong> Yes, verified phone and company email validation are built-in.</p>
<p>Request your free 72-hour Revenue Leak Audit at sagedo.in/free-demo or WhatsApp +91 6284925684.</p>
</article>`
  },

  {
    path: '/custom-crm-development-chandigarh',
    title: 'Custom CRM Chandigarh & Mohali | Zero Seat | SAGEDO',
    description: 'Custom CRM development in Chandigarh and Mohali with WhatsApp routing, Tally Prime sync, unlimited seats, and 28-day handover starting Rs 1,50,000.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "Where is SAGEDO located in Chandigarh/Mohali?", "acceptedAnswer": {"@type": "Answer", "text": "Our engineering headquarters is located at SCO-38, Mohali City Centre, Aerocity, serving clients across Chandigarh, Mohali, Panchkula, and Zirakpur."}},
    {"@type": "Question", "name": "How much does custom CRM development cost in Chandigarh?", "acceptedAnswer": {"@type": "Answer", "text": "A production custom CRM with unlimited seats, WhatsApp routing, and Tally integration costs ₹1,50,000 to ₹2,50,000 one-time at SAGEDO, compared to ₹8–15 Lakhs quoted by metro agencies."}},
    {"@type": "Question", "name": "Is custom CRM really cheaper than Zoho for small teams?", "acceptedAnswer": {"@type": "Answer", "text": "For teams under 8 users, Zoho is cost-effective. However, once your team reaches 15–25 users, a custom CRM crosses over to become dramatically cheaper, saving up to ₹25+ Lakhs over 5 years."}},
    {"@type": "Question", "name": "Can our staff be trained on the custom system easily?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. Days 22–28 of our delivery sprint include comprehensive staff training and clean, intuitive interfaces that telecallers master in less than 30 minutes."}},
    {"@type": "Question", "name": "What happens if we need changes after launch?", "acceptedAnswer": {"@type": "Answer", "text": "We offer a flat ₹25,000/month AMC that covers hosting, security patches, automated backups, and ongoing feature updates without headcount penalties."}}
  ]
}
</script>`,
    content: `<article>
<h1>Custom CRM Development in Chandigarh: Zero-Per-Seat Software for Tricity Businesses</h1>
<p>By Mukul Dhiman | September 2026 | 9 min read | SAGEDO — SCO-38, Mohali City Centre, serving Chandigarh Sector 17/34/IT Park, Panchkula, and Zirakpur.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Zoho and Salesforce cost ₹12 Lakhs/year at 100 seats. SAGEDO builds custom, unlimited-seat CRMs right here in Chandigarh &amp; Mohali for ₹1,50,000–₹2,50,000 one-time with zero per-user licensing fees and native Tally + WhatsApp integration in 28 days.</p>
<h2>Why Tricity Enterprises Are Ditching Generic SaaS Platforms</h2>
<p>Chandigarh, Mohali, and Panchkula house over 5,000 thriving manufacturing, pharma, and IT businesses. Per-seat SaaS software compounds exponentially and fails to integrate natively with Tally Prime or GST workflows without expensive add-ons.</p>
<h2>Zoho CRM vs SAGEDO Sovereign CRM (Tricity)</h2>
<table>
<tr><th>Feature</th><th>Zoho CRM (50 Seats)</th><th>SAGEDO Sovereign CRM</th></tr>
<tr><td>5-Year Software Cost</td><td>₹25,00,000+ compounding per seat</td><td>₹2,50,000 one-time + flat AMC (≈60% savings)</td></tr>
<tr><td>Per-User License Fee</td><td>₹800–₹3,000/seat/month</td><td>₹0 / User (Unlimited Team Seats)</td></tr>
<tr><td>Tally Prime Integration</td><td>Paid third-party connector ($50/mo)</td><td>Native Bi-directional Ledger Sync</td></tr>
<tr><td>Delivery SLA</td><td>3–6 Months customization delay</td><td>28 Calendar Days Handover Guarantee</td></tr>
<tr><td>Local Support</td><td>Global ticketing queue</td><td>In-person Tricity founder access &amp; training</td></tr>
</table>
<h2>FAQ — Custom CRM Development Chandigarh</h2>
<p><strong>Where is SAGEDO located?</strong> SCO-38, Mohali City Centre, Aerocity, serving Chandigarh, Mohali, Panchkula, and Zirakpur.</p>
<p><strong>How much does it cost?</strong> ₹1,50,000 to ₹2,50,000 one-time (28-day SLA, full source code included).</p>
<p><strong>Is it cheaper than Zoho?</strong> Yes, once teams grow beyond 15–25 users, saving up to ₹25+ Lakhs over 5 years.</p>
<p>Visit us at SCO-38 Mohali City Centre or WhatsApp +91 6284925684.</p>
</article>`
  },

  {
    path: '/custom-crm-development-ludhiana',
    title: 'Custom CRM Ludhiana | Factory & Exporters | SAGEDO',
    description: 'Industrial custom CRM development for Ludhiana manufacturers, textile mills, and exporters. Unlimited seats, Tally sync, 28-day delivery.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "How does SAGEDO support Ludhiana clients from Chandigarh/Mohali?", "acceptedAnswer": {"@type": "Answer", "text": "Ludhiana is just 90 minutes from our Mohali headquarters. We conduct discovery calls, kick-offs, and final staff training sessions directly at your factory or office."}},
    {"@type": "Question", "name": "Can the CRM integrate with our Tally Prime setup at Focal Point?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. We build secure local bridges that sync transactions directly with your on-premise or cloud-hosted Tally Prime server."}},
    {"@type": "Question", "name": "What is the pricing for an industrial custom CRM?", "acceptedAnswer": {"@type": "Answer", "text": "Our Sovereign Revenue Engine™ packages range from ₹1,50,000 to ₹2,50,000 one-time, delivered in 28 days with zero recurring per-user fees."}},
    {"@type": "Question", "name": "Can our sales reps book orders from remote dealer visits?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. The system includes a mobile-optimized PWA that allows sales reps to book orders offline and sync automatically upon reconnecting."}},
    {"@type": "Question", "name": "Do we own the software completely?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. We transfer 100% source code ownership and full database rights upon project handover."}}
  ]
}
</script>`,
    content: `<article>
<h1>Custom CRM Development in Ludhiana: Industrial-Grade Software for Manufacturing Hubs</h1>
<p>By Mukul Dhiman | September 2026 | 8 min read | SAGEDO — Serving Focal Point, Industrial Area A/B, Miller Ganj, and Punjab exporters.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Ludhiana's bicycle, auto-part, knitwear, and steel manufacturers require specialized quotation tracking, raw material rate indexing, and Tally ledger handoffs that off-the-shelf SaaS cannot handle. SAGEDO builds custom, zero-per-seat CRMs in 28 days from ₹1,50,000.</p>
<h2>Why Generic Cloud CRMs Break in Ludhiana Manufacturing Plants</h2>
<p>Ludhiana manufacturers deal with multi-tier dealer pricing, batch numbers, fluctuating raw material costs, and credit hold rules. Standard SaaS tools like HubSpot or Zoho require dozens of expensive workarounds. SAGEDO builds tailored manufacturing engines with automated dealer credit holds and Tally sync.</p>
<h2>Legacy Tally-Only vs SAGEDO Industrial CRM</h2>
<table>
<tr><th>Operational Need</th><th>Legacy Desktop / Tally Alone</th><th>SAGEDO Industrial CRM</th></tr>
<tr><td>Field Sales Visibility</td><td>Paper order sheets &amp; late WhatsApp calls</td><td>Real-Time Mobile Order Booking with Dealer Limits</td></tr>
<tr><td>Quotation Generation</td><td>Manual Excel sheets prone to rate errors</td><td>Automated Cost-Index Quotation Builder</td></tr>
<tr><td>Dealer Credit Control</td><td>Manual check in Tally by accountant</td><td>Automated Dispatch Hold on Overdue Accounts</td></tr>
<tr><td>Multi-User Licensing</td><td>Expensive per-seat Tally/SaaS add-on fees</td><td>Unlimited Factory, Office &amp; Field Users</td></tr>
</table>
<h2>FAQ — Custom CRM Development Ludhiana</h2>
<p><strong>Can it integrate with our Tally Prime at Focal Point?</strong> Yes, automated bi-directional ledger and dispatch sync.</p>
<p><strong>What is the delivery timeline?</strong> 28 calendar days guaranteed.</p>
<p><strong>Do we own the code?</strong> Yes, 100% source code and database ownership transferred.</p>
<p>Contact Mukul Dhiman via WhatsApp at +91 6284925684 or visit sagedo.in/free-demo.</p>
</article>`
  },

  {
    path: '/custom-crm-development-panchkula',
    title: 'Custom CRM Panchkula | Pharma & Services | SAGEDO',
    description: 'Custom CRM software for Panchkula pharma distributors, diagnostic labs, and service firms with unlimited seats, audit logs, and 28-day delivery.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "Can SAGEDO handle pharmaceutical compliance requirements?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. We structure audit logs, role-based permissions, and data integrity safeguards to ensure compliant record-keeping for healthcare and pharma distributors."}},
    {"@type": "Question", "name": "How close is your team to Panchkula?", "acceptedAnswer": {"@type": "Answer", "text": "We are located across the border at Mohali City Centre, less than 20 minutes from Panchkula Industrial Area and MDC."}},
    {"@type": "Question", "name": "How much does a Panchkula custom CRM cost?", "acceptedAnswer": {"@type": "Answer", "text": "Our complete Sovereign Revenue Engine™ builds range between ₹1,50,000 and ₹2,50,000 one-time, with zero recurring per-user license fees."}},
    {"@type": "Question", "name": "Can our Medical Representatives use this on Android smartphones?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. The system is 100% mobile-responsive and functions as an installable Progressive Web App (PWA) on any Android or iOS device."}},
    {"@type": "Question", "name": "Do we own the data?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. All databases and source code are deployed directly to your private server with zero vendor lock-in."}}
  ]
}
</script>`,
    content: `<article>
<h1>Custom CRM Development in Panchkula: Zero-License Software for Pharma &amp; Services</h1>
<p>By Mukul Dhiman | September 2026 | 8 min read | SAGEDO — Serving Industrial Area Phase 1 &amp; 2, MDC Sector 5, and Panchkula.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Panchkula's pharmaceutical distributors, diagnostic labs, and professional consultancies lose margin paying for multi-seat CRM subscriptions. SAGEDO builds custom, zero-per-seat CRMs with doctor/dealer tracking and GST invoicing in 28 days from ₹1,50,000.</p>
<h2>Why Panchkula Pharma Companies Need Custom Systems</h2>
<p>Panchkula pharma enterprises manage PCD franchise networks, MR field reporting, physician sample allocations, and chemist order flows. Standard CRM platforms charge ₹1,500/seat/month and lack pharmaceutical territory safeguards. SAGEDO builds compliant, unlimited-seat platforms.</p>
<h2>Generic Commercial SaaS vs SAGEDO Tailored Panchkula CRM</h2>
<table>
<tr><th>Feature</th><th>Off-The-Shelf SaaS</th><th>SAGEDO Custom CRM</th></tr>
<tr><td>Pharma / PCD Workflows</td><td>Not supported without complex code</td><td>Pre-built Territory, Sample &amp; Franchise Modules</td></tr>
<tr><td>License Cost for 30 MRs</td><td>₹30,000–₹60,000 every single month</td><td>₹0 (Unlimited Field Medical Reps)</td></tr>
<tr><td>WhatsApp Order Capture</td><td>Requires separate subscriptions</td><td>Native WhatsApp Cloud API Integrated</td></tr>
<tr><td>Deployment Time</td><td>2 to 4 months setup</td><td>28-Day Guaranteed Delivery SLA</td></tr>
</table>
<h2>FAQ — Custom CRM Development Panchkula</h2>
<p><strong>Can Medical Reps use this on mobile?</strong> Yes, lightweight mobile PWA works on any Android or iPhone.</p>
<p><strong>Are doctor visit records secure?</strong> Yes, sovereign database hosted on private VPS.</p>
<p><strong>How much does it cost?</strong> ₹1,50,000 to ₹2,50,000 one-time build.</p>
<p>Connect on WhatsApp at +91 6284925684 or request an audit at sagedo.in/free-demo.</p>
</article>`
  },

  {
    path: '/ai-automation-agency-zirakpur',
    title: 'AI Automation Zirakpur | Real Estate Bots | SAGEDO',
    description: '24/7 WhatsApp bots, real estate lead capture, and instant site-visit booking built for fast-moving businesses across Zirakpur and VIP Road.',
    jsonLd: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {"@type": "Question", "name": "Why is AI automation critical for Zirakpur businesses?", "acceptedAnswer": {"@type": "Answer", "text": "Zirakpur is a high-velocity transit and residential market where customers demand immediate answers. AI automation ensures no inquiry is missed during evenings, weekends, or holidays."}},
    {"@type": "Question", "name": "How much does real estate AI automation cost?", "acceptedAnswer": {"@type": "Answer", "text": "Standalone WhatsApp bots and lead-routing setups start from ₹15,000 to ₹45,000, while complete end-to-end sales engines are ₹1,50,000 one-time."}},
    {"@type": "Question", "name": "Can the bot speak both Hindi and English?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. Our AI models understand conversational Hinglish, formal Hindi, and English seamlessly, catering to all buyer demographics in Northern India."}},
    {"@type": "Question", "name": "Can we route leads to specific sales executives on PR7 or VIP Road?", "acceptedAnswer": {"@type": "Answer", "text": "Yes. The system automatically rotates leads or assigns them based on project type, unit size, or agent availability."}},
    {"@type": "Question", "name": "How fast can this be live for our current campaign?", "acceptedAnswer": {"@type": "Answer", "text": "We deploy and test production WhatsApp AI automation engines in 7 to 14 business days."}}
  ]
}
</script>`,
    content: `<article>
<h1>AI Automation Agency in Zirakpur: 24/7 WhatsApp Lead Engines for High-Velocity Hubs</h1>
<p>By Mukul Dhiman | September 2026 | 7 min read | SAGEDO — Serving VIP Road, PR7 Airport Road, and Zirakpur businesses.</p>
<h2>BLUF — the answer in 40 words</h2>
<p>Zirakpur real estate developers, hospitality venues, and retail businesses lose up to 45% of potential buyers who inquire after business hours. SAGEDO builds 24/7 autonomous WhatsApp sales bots and lead routers that engage prospects under 60 seconds from ₹45,000.</p>
<h2>The 60-Second Rule in Zirakpur's Hyper-Competitive Market</h2>
<p>When buyers click ads for properties on PR7 or VIP Road, they simultaneously click 3 competitor projects. Inquiries that wait 3 hours for a sales callback lose to whoever responds first. SAGEDO deploys conversational AI bots that greet buyers in under 45 seconds with floor plans and booking invites.</p>
<h2>Human Telecallers Alone vs SAGEDO Sales Engine</h2>
<table>
<tr><th>Metric</th><th>Traditional Telecalling Team</th><th>SAGEDO Sales Engine</th></tr>
<tr><td>Night &amp; Weekend Inquiries</td><td>Unanswered until Monday morning</td><td>Instant Conversational Reply in &lt;45s</td></tr>
<tr><td>Monthly Payroll Expense</td><td>₹45,000–₹1,00,000/mo in staff</td><td>One-Time Setup with Zero Per-Lead Fees</td></tr>
<tr><td>Catalog / Brochure Delivery</td><td>Manual typing or delayed email</td><td>Instant Automated PDF &amp; Video Delivery</td></tr>
<tr><td>Site Visit Scheduling</td><td>Back-and-forth phone tagging</td><td>Direct Calendar &amp; Google Maps Invite</td></tr>
</table>
<h2>FAQ — AI Automation Agency Zirakpur</h2>
<p><strong>Can the bot speak Hindi/Hinglish?</strong> Yes, fluent multilingual understanding.</p>
<p><strong>How fast can it launch?</strong> 7 to 14 business days for active ad campaigns.</p>
<p><strong>What is the cost?</strong> Modular setups from ₹15,000 to ₹45,000; complete sales engines ₹1,50,000.</p>
<p>WhatsApp Mukul Dhiman directly at +91 6284925684 or visit sagedo.in/free-demo.</p>
</article>`
  },

  // ── PUBLIC UTILITY ROUTES (pre-render shells for crawlers) ─────────

  {
    path: '/orders',
    title: 'Order Services & Checkout | SAGEDO India',
    description: 'Start your SAGEDO order from Rs 499, choose LaunchPad or Enterprise tiers, and pay securely via Razorpay with GST invoicing.',
    content: `<h1>Order Digital Services &amp; Checkout | SAGEDO</h1><p>Choose published fixed-price packages including SEO Fix (Rs 499 in 48 hours), WhatsApp Auto-Reply Setup (Rs 999), Full Visibility Fix covering SEO, AEO, and GEO (Rs 1,500 in 72 hours), Google Business Profile Setup (Rs 2,999 in 48 hours), Custom Website Design (Rs 10,000 in 7 to 10 days), and LaunchPad Starter, Growth, or Scale suites (Rs 15,000 to Rs 50,000).</p><p>Every order is backed by GST invoicing, milestone progress updates in your client dashboard, human engineer verification before final delivery, and Razorpay secure checkout via UPI, cards, or net banking.</p>`,
  },
  {
    path: '/login',
    noindex: true,
    title: 'Client Portal Login | SAGEDO',
    description: 'Sign in or create your SAGEDO account to place orders, track milestones, and download deliverables.',
    content: `<h1>Login | SAGEDO</h1><p>Log in to access your account, projects, and order history.</p>`,
  },
  {
    path: '/forgot-password',
    noindex: true,
    title: 'Forgot Password | SAGEDO',
    description: 'Reset your SAGEDO account password securely via email verification.',
    content: `<h1>Forgot Password | SAGEDO</h1><p>Enter your email address to receive a password reset link.</p>`,
  },
  {
    path: '/reset-password',
    noindex: true,
    title: 'Reset Password | SAGEDO',
    description: 'Set a new password for your SAGEDO client portal account.',
    content: `<h1>Reset Password | SAGEDO</h1><p>Set a new password for your SAGEDO account.</p>`,
  },
  {
    path: '/dashboard',
    noindex: true,
    title: 'Client Dashboard | SAGEDO',
    description: 'View active projects, download deliverables, and track SAGEDO order milestones.',
    content: `<h1>Dashboard | SAGEDO</h1><p>View your projects, orders, and analytics dashboard.</p>`,
  },
  {
    path: '/verify-email',
    noindex: true,
    title: 'Verify Email Address | SAGEDO',
    description: 'Confirm your email address to activate full SAGEDO dashboard access.',
    content: `<h1>Verify Email | SAGEDO</h1><p>Click the verification link sent to your email to complete your account setup.</p>`,
  },
  {
    path: '/settings',
    noindex: true,
    title: 'Account Settings | SAGEDO',
    description: 'Manage your SAGEDO profile preferences, theme, and notifications.',
    content: `<h1>Settings | SAGEDO</h1><p>Update your account settings and profile information.</p>`,
  },
  {
    path: '/order-success',
    noindex: true,
    title: 'Order Confirmed | SAGEDO',
    description: 'Your SAGEDO order has been received and queued for kickoff.',
    content: `<h1>Order Successful | SAGEDO</h1><p>Thank you for your purchase! Your order has been completed successfully.</p>`,
  },
  {
    path: '/pay',
    noindex: true,
    title: 'Secure Checkout Payment | SAGEDO',
    description: 'Complete your SAGEDO order payment securely via Razorpay.',
    content: `<h1>Payment | SAGEDO</h1><p>Complete payment for SAGEDO services.</p>`,
  },
  {
    path: '/shipping-policy',
    title: 'Digital Delivery & Shipping | SAGEDO',
    description: 'Understand how SAGEDO delivers digital websites, WhatsApp automation setups, and custom CRM source code across India.',
    content: `<h1>Digital Delivery & Shipping | SAGEDO</h1><p>SAGEDO ships digital deliverables (source code, credentials, design assets) electronically. Physical goods, where applicable, are dispatched within 3-5 business days via standard courier with tracking. For delivery questions contact hello@sagedo.in or WhatsApp +91 6284925684.</p>`,
  },
  {
    path: '/locations',
    title: 'Service Locations & City Hubs | SAGEDO',
    description: 'Explore SAGEDO service hubs across Chandigarh, Mohali, Panchkula, Zirakpur, Ludhiana, Delhi NCR, Mumbai, Bangalore, Hyderabad, and Pune.',
    content: `<h1>Regional Service Locations &amp; Hubs | SAGEDO</h1><p>Headquartered at Mohali City Centre, SAGEDO deploys sovereign revenue engines, AI agent workflows, and digital infrastructure for businesses across every major Indian metro.</p><h2>Major Metro Hubs</h2><ul><li><a href="/digital-marketing-bangalore.html">Bangalore</a></li><li><a href="/digital-marketing-chandigarh.html">Chandigarh Tri-City</a></li><li><a href="/digital-marketing-delhi.html">Delhi NCR</a></li><li><a href="/digital-marketing-hyderabad.html">Hyderabad</a></li><li><a href="/digital-marketing-mumbai.html">Mumbai</a></li><li><a href="/digital-marketing-pune.html">Pune</a></li></ul><h2>Regional Tri-City &amp; Industrial Pillars</h2><ul><li><a href="/custom-crm-development-chandigarh">Custom CRM Development Chandigarh</a></li><li><a href="/custom-crm-development-ludhiana">Custom CRM Development Ludhiana</a></li><li><a href="/custom-crm-development-panchkula">Custom CRM Development Panchkula</a></li><li><a href="/ai-automation-agency-zirakpur">AI Automation Agency Zirakpur</a></li></ul><h2>Nationwide Digital Solutions</h2><ul><li><a href="/website-development-india.html">Website Development India</a></li><li><a href="/app-development-india.html">Mobile App Development India</a></li><li><a href="/google-business-profile-setup.html">Google Business Profile Setup</a></li><li><a href="/new-business-setup-india.html">New Business Setup India</a></li><li><a href="/ai-automation-agency-india">AI Automation Agency India</a></li><li><a href="/b2b-lead-generation-systems">B2B Lead Generation Systems</a></li></ul>`,
  },
  {
    path: '/visibility',
    title: "Get Found on Google Maps & AI Search | SAGEDO",
    description: "Get your shop, workshop or clinic found on Google Maps and AI search. Chat with SAGEDO on WhatsApp for a plan that fits your budget.",
    jsonLd: `<script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Service",
      "name": "Get Found on Google Maps & AI Search",
      "description": "Get your shop, workshop or clinic found on Google Maps and AI search. Chat with SAGEDO on WhatsApp for a plan that fits your budget.",
      "provider": {
        "@type": "Organization",
        "name": "SAGEDO",
        "alternateName": ["SAGE DO", "SageDo"],
        "url": "https://sagedo.in"
      },
      "areaServed": {
        "@type": "Country",
        "name": "India"
      },
      "serviceType": "Local SEO & AI Search Visibility"
    }
    </script>`,
    content: `
      <h1>Get found on Google Maps and in AI search</h1>
      <p>When someone nearby searches for what you sell, your business should show up with the right name, phone and hours. We set that up so customers reach you by call or WhatsApp.</p>
      <p>Based in Mohali, built for businesses across Punjab, Chandigarh and North India.</p>
      <h2>Pick your kind of business</h2>
      <h3>Shop / Retail / Services</h3>
      <p>Be the shop people find when they search nearby</p>
      <p>Customers search "near me" and call the first few names they see. We make sure yours is complete, correct and easy to call.</p>
      <ul>
        <li>Complete Google profile with photos, hours and categories.</li>
        <li>Same name, address and phone on every listing.</li>
        <li>Call and WhatsApp buttons that reach you directly.</li>
      </ul>
      <h2>What we do</h2>
      <p>01 Google Maps. Show up when people search nearby. Google shows a few local businesses first. We fix the basics it looks at: a complete profile, correct details and consistent listings.</p>
      <p>02 AI search answers. Be easy for AI to read. Tools like Google AI and Perplexity answer questions directly. They use businesses whose details are clear on the web. We make yours clear.</p>
      <p>03 ChatGPT and Gemini. Be easy to find when people ask. People now ask "best [your trade] near me". We organise your details and content so these tools can read them.</p>
      <h2>Our 10-point checklist</h2>
      <ol>
        <li>Business details marked up so search engines read them correctly</li>
        <li>Your site can be read by Google and AI crawlers</li>
        <li>Loads fast and works on a phone</li>
        <li>Same name, address and phone everywhere</li>
        <li>Clear answers to common customer questions</li>
        <li>Content written the way customers actually ask</li>
        <li>Call and WhatsApp buttons tested and working</li>
        <li>Visitor tracking only after they accept cookies</li>
        <li>Page doesn't jump while loading</li>
        <li>At the end, you get your files and logins</li>
      </ol>
      <p>We don't promise #1 rankings or that AI tools will name you. Nobody honestly can. We do the groundwork: correct details everywhere, clean data, a site that can be read, and a working WhatsApp path.</p>
      <h2>Tell us what you need</h2>
      <p>Three taps. Your choices come to us on WhatsApp and we reply there.</p>
    `,
  },
  {
    path: '/get-found',
    title: "Get Found on Google, Maps and AI Assistants | SAGEDO",
    description: "Get found by nearby buyers and AI assistants with Rs 499 SEO fixes, Google Business setup, Full Visibility Fix, fast websites, and local SEO.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "What is included in the Rs 499 SEO Fix?", "acceptedAnswer": { "@type": "Answer", "text": "AI audits your website and a human specialist from SAGEDO fixes the top priority SEO issues and signs off on your report within 48 hours." } },
        { "@type": "Question", "name": "How is Full Visibility Fix (Rs 1,500) different from basic SEO?", "acceptedAnswer": { "@type": "Answer", "text": "Full Visibility Fix covers SEO, AEO (Answer Engine Optimization), and GEO (Generative Engine Optimization) so people and AI assistants can find you." } }
      ]
    })}</script>`,
    content: `
      <h1>Make it easy for buyers and AI tools to find your business.</h1>
      <p>When someone searches nearby on Google Maps or asks ChatGPT and Gemini who to trust, your website and profile should show up clearly with accurate details. We handle SEO, AEO, GEO, websites, apps, logos, and launch visuals with human verification.</p>
      <p>SEO Fix (Rs 499), Full Visibility Fix (Rs 1,500), Google Business Profile, fast websites, mobile apps, logos, and banners plus our mobile speed estimator.</p>
      <p>Need something physical? Visit <a href="/partners">SAGEDO-Verified Partners</a>.</p>
    `,
  },
  {
    path: '/get-customers',
    title: "Get Customers on WhatsApp, Ads and Referrals | SAGEDO",
    description: "Convert clicks into buyers with WhatsApp Auto-Reply at Rs 999, missed-call text-back, Meta & Google Ads management, and referral engines.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "How fast does WhatsApp Auto-Reply go live?", "acceptedAnswer": { "@type": "Answer", "text": "We draft your flow within 24 hours. Go-live depends on Meta WhatsApp Business verification approval and SAGEDO handles the paperwork." } },
        { "@type": "Question", "name": "Why use Missed-Call Text-Back?", "acceptedAnswer": { "@type": "Answer", "text": "Missed callers immediately receive a helpful SMS or WhatsApp reply so buyers stay engaged instead of calling competitors." } }
      ]
    })}</script>`,
    content: `
      <h1>Reply in seconds and turn inquiries into paying buyers.</h1>
      <p>WhatsApp Auto-Reply Setup (Rs 999), Missed-Call Text-Back, lead generation, ads management, social branding, and referral loops.</p>
      <p>Need something physical? Visit <a href="/partners">SAGEDO-Verified Partners</a>.</p>
    `,
  },
  {
    path: '/run-smoothly',
    title: "Run Smoothly | Zero-Seat CRM & AI Bots | SAGEDO",
    description: "Own your custom CRM and workflows with zero per-seat fees. Explore WhatsApp sales bots, Tally sync, AI agents, and order tracking at SAGEDO.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "How much can a team save compared to Zoho or HubSpot?", "acceptedAnswer": { "@type": "Answer", "text": "Teams eliminate recurring per-seat monthly software licenses by owning a custom zero-seat CRM outright." } },
        { "@type": "Question", "name": "Can SAGEDO connect with Tally?", "acceptedAnswer": { "@type": "Answer", "text": "Yes. SAGEDO integrates CRM, WhatsApp, and GST invoicing workflows cleanly with Tally Prime." } }
      ]
    })}</script>`,
    content: `
      <h1>Software built for how your team actually works, with zero monthly per-seat tax.</h1>
      <p>Zero-seat Custom CRM, automations, AI agents, order tracking, Sovereign Engine showcase, and Zoho vs SAGEDO total-cost table.</p>
      <p>Need something physical? Visit <a href="/partners">SAGEDO-Verified Partners</a>.</p>
    `,
  },
  {
    path: '/be-remembered',
    title: "Be Remembered | Brand QA & Release Standards | SAGEDO",
    description: "Stand behind every promise with our Studio Release Certificate, multi-gate QA checklist, 90% refund guarantee, and verified client proof.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "Who signs the Studio Release Certificate?", "acceptedAnswer": { "@type": "Answer", "text": "A senior human engineer signs off after hands-on testing of speed, security, forms, and calculations." } },
        { "@type": "Question", "name": "How does your 90% refund policy work?", "acceptedAnswer": { "@type": "Answer", "text": "If an agreed milestone is missed or does not match agreed specifications after revisions, request a 90% refund within 7 days of delivery; 10% covers non-recoverable API and setup costs." } }
      ]
    })}</script>`,
    content: `
      <h1>Earn lasting trust with signed quality checks and verified proof.</h1>
      <p>Studio Release Certificate, QA checklist, written refund guarantee, review automation, and verified customer outcomes.</p>
      <p>Need something physical? Visit <a href="/partners">SAGEDO-Verified Partners</a>.</p>
    `,
  },
  {
    path: '/stop-the-leaks',
    title: "Stop the Leaks | Leakage & AI Speed Audit | SAGEDO",
    description: "Find where leads and margin slip away using SAGEDO's Revenue Leakage Calculator, 60-second AI Readiness Check, and mobile site speed audits.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "How accurate is the Revenue Leakage Calculator?", "acceptedAnswer": { "@type": "Answer", "text": "It models revenue lost to slow replies and per-seat SaaS rent based on your inquiry volume and average deal size." } },
        { "@type": "Question", "name": "What does the AI Workflow Audit deliver?", "acceptedAnswer": { "@type": "Answer", "text": "A clear prioritized roadmap showing automation opportunities, speed wins, and visibility fixes." } }
      ]
    })}</script>`,
    content: `
      <h1>Find out where leads, speed, and margin are leaking every week.</h1>
      <p>Interactive Revenue Leakage Calculator, AI Readiness Check, workflow and visibility audits, and real-time analytics dashboards.</p>
      <p>Need something physical? Visit <a href="/partners">SAGEDO-Verified Partners</a>.</p>
    `,
  },
  {
    path: '/partners',
    title: "Partner Network | Online & Physical Help | SAGEDO",
    description: "SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        { "@type": "Question", "name": "How does the SAGEDO Partner Network work?", "acceptedAnswer": { "@type": "Answer", "text": "SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups. We send customers to each other." } },
        { "@type": "Question", "name": "Does SAGEDO charge clients extra for partner introductions?", "acceptedAnswer": { "@type": "Answer", "text": "No. Partner pricing is shared directly and clearly before any agreement, and SAGEDO may earn a referral fee without raising your cost." } }
      ]
    })}</script>`,
    content: `
      <h1>SAGEDO builds and runs the online side of your business.</h1>
      <p>SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups. We send customers to each other.</p>
      <h2>Two clear paths</h2>
      <ul>
        <li><strong>I need a partner:</strong> Connect with verified local partners for offices, furniture, signage, printing, CA tax filings, legal paperwork, insurance, or business banking.</li>
        <li><strong>I want to partner with SAGEDO:</strong> Mutual referral network for physical-business providers and client advisors serving Indian founders.</li>
      </ul>
      <p>No invented partner logos or inflated counts. Every match goes through a manual human introduction at <a href="/partners">/partners</a>.</p>
    `,
  },
  {
    path: '/feedback',
    noindex: true,
    title: "Share Client Feedback | SAGEDO Reviews",
    description: "Worked with SAGEDO? Share a quick public review of your experience with our team. Published after review with your permission.",
    content: `<h1>Share Your Feedback With SAGEDO</h1><p>Worked with our Mohali AI and engineering team on a website, SEO fix, Google Business Profile setup, WhatsApp bot, or custom CRM build? Share an honest review of turnaround speed, communication, and final delivery quality.</p><p>All client submissions are reviewed by our team before appearing on the <a href="/wall-of-fame">SAGEDO Wall of Fame</a> so only genuine verified project notes appear publicly. You can attach project screenshots, rating, and your business name in under two minutes, or message hello@sagedo.in if you need direct follow-up support on a live deliverable.</p>`,
  },
  {
    path: '/share-your-experience',
    title: "20-Second Feedback Hub | SAGEDO",
    description: "Share your verified experience or tell us why you didn't buy. Help SAGEDO engineer better digital systems for Indian MSMEs.",
    content: `<h1>20-Second Feedback Hub</h1><p>Help SAGEDO engineer better websites, automations, and support for Indian founders.</p>`,
  },
  {
    path: '/build-my-site',
    title: "Build Your Website Draft Free in 30 Seconds | SAGEDO",
    description: "Type or speak what your business does to see an instant website draft. Edit the text live, preview desktop or mobile, and ask our team to launch it.",
    jsonLd: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "name": "SAGEDO Instant Website Draft Builder",
      "url": "https://sagedo.in/build-my-site",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "All",
      "description": "Type or speak one short description of your business to generate an instant draft website preview, edit the text live, and ask SAGEDO's team to launch it.",
      "offers": {
        "@type": "Offer",
        "name": "Website Design & Development",
        "price": "10000",
        "priceCurrency": "INR",
        "url": "https://sagedo.in/orders?package=b02"
      }
    })}</script>`,
    content: `
      <h1>Build Your Business Website Draft in Seconds</h1>
      <p>Describe your business or tap the mic to speak. Edit your instant draft live, preview desktop or mobile, and ask our team to launch it with Google search visibility (SEO).</p>
      <p>Want our team to polish and launch your draft? Order <a href="/orders?package=b02">Website Design &amp; Development (Rs 10,000)</a> or <a href="/orders?package=smb_starter">LaunchPad Starter (Rs 15,000)</a>.</p>
    `,
  },
  {
    path: '/partnerships',
    title: "Empaneled Partner Network | CAs & Agencies | SAGEDO",
    description: "Partner with SAGEDO for CAs, lawyers, HR firms, and agencies offering verified websites, GST digital setups, and CRM infrastructure to clients.",
    content: `<h1>Empaneled Partner Network</h1><p>Partner with SAGEDO to offer fast websites, Google visibility, and custom CRMs for your business clients.</p>`,
  },
  {
    path: '/free-demo/thanks',
    noindex: true,
    title: "Preview Request Received | SAGEDO",
    description: "We received your free 24-hour preview request and will share drafts on WhatsApp.",
    content: `<h1>Preview Request Received</h1><p>Our team will reach out on WhatsApp within 24 hours with your custom preview.</p>`,
  },
  {
    path: '/admin',
    noindex: true,
    title: "Admin Command Center | SAGEDO",
    description: "Internal SAGEDO operations workspace for managing client orders and updates.",
    content: `<h1>Admin Command Center</h1><p>Sign in with administrator credentials to manage orders and requests.</p>`,
  },
  {
    path: '/partner',
    noindex: true,
    canonicalPath: '/agency-partner',
    title: "Partner Program Portal | SAGEDO",
    description: "Partner with SAGEDO as your NDA-backed white-label build arm for client websites, apps, and AI systems.",
    content: `<h1>Agency Partner Program</h1><p>Visit <a href="/agency-partner">White-Label Agency Partner Program</a> to apply.</p>`,
  },
  {
    path: '/app',
    noindex: true,
    title: "SAGEDO AI Workspace | Mobile Assistant & Orders",
    description: "Use Sage chat, voice assistant, and quick order tracking in the SAGEDO web app.",
    content: `<h1>SAGEDO AI Workspace</h1><p>Interactive web app for Sage AI assistant and quick SAGEDO service orders.</p>`,
  }
];

// ═══════════════════════════════════════════════════════════════════════════
// MAIN LOGIC
// ═══════════════════════════════════════════════════════════════════════════

function prerender() {
  const indexPath = path.join(DIST_DIR, 'index.html');
  
  if (!fs.existsSync(indexPath)) {
    console.error('❌ dist/index.html not found. Run `vite build` first.');
    process.exit(1);
  }

  validateExpandedContent();
  const effectiveRoutes = [
    ...routes
      .filter((r) => !MERGE_REDIRECT_PATHS.has(r.path))
      .map((r) => {
        if (!EXPANDED_CONTENT_BY_PATH[r.path]) return r;
        const merged = { ...r, ...EXPANDED_CONTENT_BY_PATH[r.path] };
        if (merged.jsonLd) {
          merged.jsonLd = JSON.parse(
            JSON.stringify(merged.jsonLd).replace(/\s*\u2014\s*/g, ' - ')
          );
        }
        return merged;
      }),
    ...buildVerticalPrerenderRoutes(),
  ];

  const indexHtml = fs.readFileSync(indexPath, 'utf-8');
  let successCount = 0;

  for (const route of effectiveRoutes) {
    // Build target path
    const routeDir = path.join(DIST_DIR, route.path === '/' ? '' : route.path);
    const targetFile = route.path === '/'
      ? path.join(DIST_DIR, 'index.html')
      : path.join(routeDir, 'index.html');

    // Create directories
    if (route.path !== '/') {
      fs.mkdirSync(routeDir, { recursive: true });
    }

    let html = indexHtml;

    // 1. Replace <title>
    html = html.replace(
      /<title>.*?<\/title>/,
      `<title>${escapeHtml(route.title)}</title>`
    );

    // 2. Replace first meta description and inject robots meta
    html = html.replace(
      /<meta name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${escapeHtml(route.description)}" />\n  <meta name="robots" content="${route.noindex ? 'noindex, nofollow' : 'index, follow'}" />`
    );

    // 3. Replace canonical
    const targetPath = route.canonicalPath || route.path;
    const canonicalUrl = `https://sagedo.in${targetPath === '/' ? '/' : targetPath}`;
    html = html.replace(
      /<link rel="canonical".*?\/>/,
      `<link rel="canonical" href="${canonicalUrl}" />`
    );

    // 4. Replace first OG title and description
    html = html.replace(
      /<meta property="og:title".*?\/>/,
      `<meta property="og:title" content="${escapeHtml(route.title)}" />`
    );
    html = html.replace(
      /<meta property="og:description"[\s\S]*?\/>/,
      `<meta property="og:description" content="${escapeHtml(route.description)}" />`
    );
    html = html.replace(
      /<meta property="og:url".*?\/>/,
      `<meta property="og:url" content="${canonicalUrl}" />`
    );
    // 4c. Replace Twitter title and description
    html = html.replace(
      /<meta name="twitter:title".*?\/>/,
      `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`
    );
    html = html.replace(
      /<meta name="twitter:description"[\s\S]*?\/>/,
      `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`
    );
    // 4b. On subroutes, remove homepage FAQPage from @graph to prevent duplicate FAQPage schemas
    if (route.path !== '/') {
      html = html.replace(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/, (match, jsonContent) => {
        try {
          const parsed = JSON.parse(jsonContent.trim());
          if (parsed['@graph'] && Array.isArray(parsed['@graph'])) {
            parsed['@graph'] = parsed['@graph'].filter(entity => entity['@type'] !== 'FAQPage');
            return `<script type="application/ld+json">\n${JSON.stringify(parsed, null, 2)}\n</script>`;
          }
        } catch (e) {}
        return match;
      });
    }

    // 5. Inject Article JSON-LD schema for blog posts
    //    This gives Google rich snippet data (author, date, reading time)
    if (route.path.startsWith('/blog/') && route.path !== '/blog') {
      const articleTitle = route.title.split(' | ')[0] || route.title;
      const articleSchemaObj = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": articleTitle,
        "description": route.description,
        "author": {
          "@type": "Person",
          "name": "Mukul Dhiman",
          "url": "https://sagedo.in/about-founder"
        },
        "publisher": {
          "@type": "Organization",
          "name": "SAGEDO",
          "alternateName": ["SAGE DO", "Sage Do", "SageDo"],
          "url": "https://sagedo.in",
          "sameAs": [
            "https://x.com/Sagedoai",
            "https://www.instagram.com/sagedoai00/",
            "https://www.linkedin.com/company/sagedo-in/",
            "https://www.youtube.com/@SageDo-Ai",
            "https://play.google.com/store/apps/details?id=com.sagedo.app"
          ],
          "logo": {
            "@type": "ImageObject",
            "url": "https://sagedo.in/sagedo_logo_pro_clean.png"
          }
        },
        "mainEntityOfPage": {
          "@type": "WebPage",
          "@id": `https://sagedo.in${route.path}`
        },
        "url": `https://sagedo.in${route.path}`,
        "image": "https://sagedo.in/sagedo_logo_pro_clean.png",
        "inLanguage": "en"
      };
      const articleSchema = `<script type="application/ld+json">\n${JSON.stringify(articleSchemaObj, null, 2)}\n</script>`;
      // Inject before </head>
      html = html.replace('</head>', `${articleSchema}\n</head>`);
    }

    // 5b. Inject optional route-specific JSON-LD (e.g., FAQPage on pillar posts)
    if (route.jsonLd) {
      html = html.replace('</head>', `${route.jsonLd}\n</head>`);
    }

    // 5c. Make Vite main stylesheet non-render-blocking (paired with inline critical hero CSS & main.tsx ready wait)
    html = html.replace(
      /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/[^"]+\.css)"\s*>/i,
      `<link rel="preload" as="style" crossorigin href="$1" data-sagedo-main-css="true" onload="this.onload=null;this.rel='stylesheet'">\n  <noscript><link rel="stylesheet" crossorigin href="$1"></noscript>`
    );

    // 6. Replace static SSR initial shell inside #root for every non-home route so FCP/LCP paints without blocking
    //    on full CSS/JS while preserving a single <h1> per document.
    if (route.path !== '/') {
      const h1Match = route.content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const firstPMatch = route.content.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const h1Text = h1Match ? h1Match[1] : escapeHtml(route.title.split('|')[0].trim());
      const subText = firstPMatch ? firstPMatch[1] : escapeHtml(route.description);

      const ssrHeroShell =
        route.path === '/orders'
          ? `<nav class="sagedo-ssr-nav" aria-label="Primary Navigation"><a href="/" class="sagedo-ssr-brand">SAGEDO</a></nav>
    <div class="sagedo-ssr-shell" style="background:#08080a">
      <section style="padding:32px 16px 48px;max-width:80rem;margin:0 auto">
        <div style="max-width:36rem;margin-bottom:24px">
          <h1 class="sagedo-ssr-h1" style="margin-bottom:12px">Place Your Order</h1>
          <p class="sagedo-ssr-sec-sub" style="margin-top:0;color:#a1a1aa">Tell us what you need. Our AI + Human execution team delivers within 24–48 hours.</p>
        </div>
      </section>
    </div>`
          : `<nav class="sagedo-ssr-nav" aria-label="Primary Navigation"><a href="/" class="sagedo-ssr-brand">SAGEDO</a></nav>
    <div class="sagedo-ssr-shell">
      <section class="sagedo-ssr-sec">
        <div class="sagedo-ssr-wrap">
          <h1 class="sagedo-ssr-h1">${h1Text}</h1>
          <p class="sagedo-ssr-sec-sub">${subText}</p>
        </div>
      </section>
    </div>`;

      // Convert any h1 inside route.content to h2 inside <noscript> so there is strictly 1 <h1> in the document
      const noscriptSafeContent = route.content
        .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
        .replace(/<\/h1>/gi, '</h2>');

      const seoBlock = `<!-- Pre-rendered SEO content for: ${route.path} -->
    <noscript>
      <div style="max-width:800px;margin:24px auto;padding:20px;font-family:system-ui,sans-serif;color:#d4d4d4;line-height:1.6">
        ${noscriptSafeContent}
      </div>
    </noscript>`;

      html = html.replace(
        /<div id="root">[\s\S]*?<\/div>\s*<script>\s*\/\/ Route-specific SEO/,
        `<div id="root">\n    ${ssrHeroShell}\n    ${seoBlock}\n  </div>\n  <script>\n  // Route-specific SEO`
      );
    } else if (route.content) {
      const noscriptSafeContent = route.content
        .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
        .replace(/<\/h1>/gi, '</h2>');
      html = html.replace(
        /<noscript>[\s\S]*?<\/noscript>/,
        `<noscript>\n      <div style="max-width:800px;margin:24px auto;padding:20px;font-family:system-ui,sans-serif;color:#d4d4d4;line-height:1.6">\n        ${noscriptSafeContent}\n      </div>\n    </noscript>`
      );
    }

    // Write file
    fs.writeFileSync(targetFile, html, 'utf-8');
    successCount++;
    console.log(`  ✓ ${route.path}`);
  }

  // Generate real dist/404.html served with HTTP 404 by Vercel
  let notFoundHtml = indexHtml;
  const nfTitle = 'Page Not Found (404) | SAGEDO';
  const nfDesc = 'The page you requested could not be found. Return to SAGEDO home or browse services.';
  notFoundHtml = notFoundHtml.replace(/<title>.*?<\/title>/, `<title>${nfTitle}</title>`);
  notFoundHtml = notFoundHtml.replace(
    /<meta name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${nfDesc}" />\n  <meta name="robots" content="noindex, nofollow" />`
  );
  notFoundHtml = notFoundHtml.replace(/<link rel="canonical".*?\/>/, `<link rel="canonical" href="https://sagedo.in/404" />`);
  notFoundHtml = notFoundHtml.replace(/<meta property="og:title".*?\/>/, `<meta property="og:title" content="${nfTitle}" />`);
  notFoundHtml = notFoundHtml.replace(/<meta property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${nfDesc}" />`);
  notFoundHtml = notFoundHtml.replace(/<meta property="og:url".*?\/>/, `<meta property="og:url" content="https://sagedo.in/404" />`);
  notFoundHtml = notFoundHtml.replace(/<meta name="twitter:title".*?\/>/, `<meta name="twitter:title" content="${nfTitle}" />`);
  notFoundHtml = notFoundHtml.replace(/<meta name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${nfDesc}" />`);
  notFoundHtml = notFoundHtml.replace(
    /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/[^"]+\.css)"\s*>/i,
    `<link rel="preload" as="style" crossorigin href="$1" data-sagedo-main-css="true" onload="this.onload=null;this.rel='stylesheet'">\n  <noscript><link rel="stylesheet" crossorigin href="$1"></noscript>`
  );
  notFoundHtml = notFoundHtml.replace(
    /<div id="root">[\s\S]*?<\/div>\s*<script>\s*\/\/ Route-specific SEO/,
    `<div id="root">\n    <nav class="sagedo-ssr-nav" aria-label="Primary Navigation"><a href="/" class="sagedo-ssr-brand">SAGEDO</a></nav>\n    <div class="sagedo-ssr-shell"><section class="sagedo-ssr-sec"><div class="sagedo-ssr-wrap"><h1 class="sagedo-ssr-h1">404 - Page Not Found</h1><p class="sagedo-ssr-sec-sub">${nfDesc}</p><p style="margin-top:20px"><a href="/" style="color:#f59e0b;font-weight:700">Return Home</a> | <a href="/services" style="color:#e5e5e5">Browse Services</a></p></div></section></div>\n  </div>\n  <script>\n  // Route-specific SEO`
  );
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundHtml, 'utf-8');
  console.log('  ✓ /404.html');

  console.log(`\n✅ Pre-rendered ${successCount}/${effectiveRoutes.length} routes + 404.html in dist/`);
  console.log('   Each page now has unique title, meta, canonical, OG tags, and body content.');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

prerender();
