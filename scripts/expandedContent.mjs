import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

export const MERGE_REDIRECT_PATHS = new Set([
  '/alternatives/agency-alternative',
  '/alternatives/freelancer-alternative',
  '/alternatives/diy-ai-alternative',
  '/refer',
  '/shipping-policy',
  '/share-your-experience',
  '/partnerships',
  '/partner',
]);

// Exact prices verified against shared/pricing.ts
const VERTICAL_PACKAGE_META = {
  seo_fix: { name: 'SEO Fix (audit + fix)', price: 'Rs 499' },
  whatsapp_autoreply: { name: 'WhatsApp Auto-Reply Setup', price: 'Rs 999' },
  full_visibility_fix: { name: 'Full Visibility Fix (SEO + AEO + GEO)', price: 'Rs 1,500' },
  b02: { name: 'Website Design & Development', price: 'Rs 10,000' },
  b05: { name: 'Lead Generation & Custom CRM', price: 'Rs 30,000' },
  b10: { name: 'Google Business Profile', price: 'Rs 2,999' },
  smb_starter: { name: 'LaunchPad Starter', price: 'Rs 15,000' },
  smb_growth: { name: 'LaunchPad Growth', price: 'Rs 35,000' },
  launch_full: { name: 'Sovereign Revenue Engine', price: 'Rs 1,50,000' },
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderList(items) {
  return `<ul>\n${items.map((item) => `  <li>${item}</li>`).join('\n')}\n</ul>`;
}

function buildStructuredGuide({
  h1,
  intro,
  howItWorksTitle = 'How It Works',
  howItWorks,
  timelineTitle = 'Honest Delivery Timeline',
  timeline,
  whatWeNeedTitle = 'What We Need From You',
  whatWeNeed,
  pricingTitle = 'Published Pricing',
  pricing,
  faqs,
  ctaLabel,
  ctaHref,
  extraHtml = '',
}) {
  const faqHtml = faqs
    .map(
      (f) =>
        `  <div style="margin-bottom:14px"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`
    )
    .join('\n');

  return `
<h1>${esc(h1)}</h1>
<p>${intro}</p>
${extraHtml}
<h2>${esc(howItWorksTitle)}</h2>
${renderList(howItWorks)}

<h2>${esc(timelineTitle)}</h2>
<p>${timeline}</p>

<h2>${esc(whatWeNeedTitle)}</h2>
${renderList(whatWeNeed)}

<h2>${esc(pricingTitle)}</h2>
${renderList(pricing)}

<h2>Frequently Asked Questions</h2>
${faqHtml}

<p><strong>Next step:</strong> <a href="${esc(ctaHref)}">${esc(ctaLabel)}</a></p>
`.trim();
}

export const EXPANDED_CONTENT_BY_PATH = {
  '/': {
    title: 'SAGEDO (SAGE DO) | AI Business Systems, SEO & CRMs',
    description:
      'SAGEDO builds websites, Google Business Profiles, WhatsApp bots, and zero-seat CRMs from Mohali for Indian businesses. Start from Rs 499.',
    content: buildStructuredGuide({
      h1: 'SAGEDO (SAGE DO): Speed of AI. Precision of Humans.',
      intro:
        'SAGEDO (SAGE DO) is an AI and human execution studio headquartered at SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, serving businesses remotely across India. We combine AI drafting speed with human quality checks to build fast websites, search visibility setups, WhatsApp reply flows, and zero-seat CRMs (Customer Relationship Management systems where your whole team logs in without monthly per-user seat fees).',
      howItWorks: [
        '<strong>Pick a focused starter fix or submit your brief:</strong> Choose an affordable entry fix such as SEO Fix (Rs 499), WhatsApp Auto-Reply Setup (Rs 999), Full Visibility Fix (Rs 1,500), or request a free 24-hour working preview.',
        '<strong>Human-reviewed build:</strong> Every layout, technical tag, AEO (Answer Engine Optimization so question boxes pull accurate answers), and GEO (Generative Engine Optimization so AI assistants summarize your business cleanly) block is checked by our Mohali team.',
        '<strong>Clear tracking and handover:</strong> Follow status updates directly inside <a href="/orders">Orders</a> or the 5-tab <a href="/app">SAGEDO Web App</a> with full access handed over at completion.',
      ],
      timeline:
        'SEO Fix (Rs 499) and Google Business Profile Setup (Rs 2,999) ship in 48 hours. Full Visibility Fix (Rs 1,500) completes in 72 hours. Custom websites (Rs 10,000) deliver in 7 to 10 days, LaunchPad Starter (Rs 15,000) in 7 days, LaunchPad Growth (Rs 35,000) in 14 days, and Sovereign Revenue Engine (Rs 1,50,000) in 28 calendar days. WhatsApp Auto-Reply go-live depends on Meta Business verification.',
      whatWeNeed: [
        'Your business name, Mohali or pan-India city service area, WhatsApp phone number, and official contact email.',
        'A list of your main products, services, consultation hours, or price ranges in plain words.',
        'Your existing website URL or Google Maps link (if you already have one; if not, we start fresh from your brief).',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499 | WhatsApp Auto-Reply Setup: Rs 999 | Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'Google Business Profile: Rs 2,999 | Website Design & Development: Rs 10,000 | Lead Generation & Custom CRM: Rs 30,000.',
        'LaunchPad Starter: Rs 15,000 | LaunchPad Growth: Rs 35,000 | Sovereign Revenue Engine: Rs 1,50,000 | Full catalog at <a href="/services">Services</a>.',
      ],
      faqs: [
        {
          q: 'Where is SAGEDO located and how do we work together?',
          a: 'SAGEDO works from SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306 and executes remotely for businesses across India over WhatsApp, calls, and shared dashboards.',
        },
        {
          q: 'What does AI + human execution mean?',
          a: 'AI handles first drafts, technical audits, and structured schema formatting fast, while human engineers and editors verify copy, responsiveness, links, and deployment before anything goes live.',
        },
        {
          q: 'Can I preview a site direction before paying for a full build?',
          a: 'Yes. Try the free site draft builder at /build-my-site or request a free 24-hour working preview at /free-demo.',
        },
      ],
      ctaLabel: 'See our full service catalog or request a free preview at /free-demo',
      ctaHref: '/free-demo',
    }),
  },

  '/about': {
    title: 'About SAGEDO (SAGE DO) | Mohali AI & Human Execution Studio',
    description:
      'Meet the Mohali team behind SAGEDO. We combine AI speed with human accuracy to build websites, search visibility, and custom workflows across India.',
    content: buildStructuredGuide({
      h1: 'About SAGEDO: Speed of AI. Precision of Humans.',
      intro:
        'SAGEDO (SAGE DO) started in Mohali with one practical rule: small and growing businesses in India should not have to choose between expensive multi-month agencies and half-finished DIY templates. From our studio at SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, we work remotely with founders, clinics, institutes, shops, advisors, and manufacturers across India.',
      howItWorks: [
        '<strong>Practical scoping instead of sales fluff:</strong> Every inquiry starts with a plain breakdown of what will actually move search visibility, inquiry speed, or conversion on mobile phones.',
        '<strong>AI-assisted drafting, human verification:</strong> Our team uses AI tools for structured research and clean code generation, then runs manual checks across mobile layouts, forms, speed, and payment flows.',
        '<strong>Full ownership for the client:</strong> Codebases, domains, Google Business Profiles, and custom dashboards belong directly to your business rather than being locked inside a proprietary rental platform.',
      ],
      timeline:
        'Entry technical fixes like SEO Fix (Rs 499) finish within 48 hours. Custom websites (Rs 10,000) ship in 7 to 10 days, while complete LaunchPad and custom CRM systems follow published 7-day to 28-day schedules.',
      extraHtml: `<h2>Why Mohali HQ + Remote Pan-India Works Better Than Heavy Overhead</h2>
<p>Traditional agencies charge high monthly retainers to fund big metro offices and account layers. By operating lean from Mohali and pairing structured AI tools with experienced human engineers, SAGEDO focuses budgets on actual website architecture, mobile speed, schema accuracy, WhatsApp automation, and clear buyer messaging that works across India.</p>`,
      whatWeNeed: [
        'A clear description of what your business sells and which city or region you serve.',
        'One decision-maker reachable on WhatsApp or call during build review checkpoints.',
        'Access to your domain registrar or Google Business account only when publishing live updates.',
      ],
      pricing: [
        'Starter technical and visibility fixes: Rs 499 to Rs 1,500.',
        'Business websites and Google Business setup: Rs 2,999 to Rs 15,000.',
        'Zero-seat CRMs, mobile apps, and multi-system engines: Rs 30,000 to Rs 3,50,000.',
      ],
      faqs: [
        {
          q: 'Why does the name SAGEDO mean Sage + Do?',
          a: 'Sage stands for structured technical planning, and Do stands for finishing the work reliably so you get live software rather than strategy slides.',
        },
        {
          q: 'Do you maintain physical offices outside Mohali?',
          a: 'No. Our single office is in Aerocity, Mohali, Punjab, and we collaborate remotely with clients across India via WhatsApp, calls, and email.',
        },
        {
          q: 'How can I verify ongoing progress once I place an order?',
          a: 'Every signed-in customer gets live order activity timestamps in /orders and the /app Orders tab, plus email notifications on status changes.',
        },
      ],
      ctaLabel: 'Browse fixed-price services or start with a free discovery call',
      ctaHref: '/services',
    }),
  },

  '/careers': {
    title: 'Careers at SAGEDO | AI Systems & Web Execution Team in Mohali',
    description:
      'Apply to join SAGEDO in Mohali or remote India across frontend engineering, full-stack systems, content clarity, and client delivery roles.',
    content: buildStructuredGuide({
      h1: 'Build Practical Digital Systems With SAGEDO',
      intro:
        'SAGEDO operates out of SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, hiring builders who care about clean execution, plain English communication, and real software that holds up in production. We look for teammates who know how to pair modern AI coding tools with disciplined testing and human judgment.',
      howItWorks: [
        '<strong>Submit your application online:</strong> Share your role track, work links (GitHub, live deployed URLs, or written samples), and city availability through the Careers form.',
        '<strong>Focused practical task review:</strong> Instead of generic trivia rounds, candidates review a realistic website speed issue, workflow bug, or copy clarity exercise.',
        '<strong>Short founder conversation:</strong> Discuss working norms, ownership expectations, Mohali hybrid or remote coordination, and compensation clearly.',
      ],
      timeline:
        'Applications submitted through the Careers form are logged directly into our review queue. Shortlisted candidates typically hear back within 3 to 5 working days.',
      extraHtml: `<h2>Who Thrives on the SAGEDO Execution Team</h2>
<p>We work fast, communicate directly in plain English without corporate jargon, and verify every deliverable against real mobile screens before calling it done. If you enjoy solving practical business problems across React, Node.js, PostgreSQL, technical SEO, AEO (Answer Engine Optimization), and clean customer-facing writing, you will fit smoothly here.</p>`,
      whatWeNeed: [
        'Your name, email address, WhatsApp number, and preferred role focus (Frontend/Full-Stack Engineering, AI Workflow Setup, Technical SEO & Copy, or Operations).',
        'Links to 1 to 3 live projects, repositories, or real writing you built yourself, with a brief note on your exact contribution.',
        'Confirmation of your location and whether you prefer Mohali hybrid collaboration or remote work.',
      ],
      pricing: [
        'Role compensation matches skill depth and ownership level; there are zero application fees or unpaid multi-week screening tasks.',
        'Active contractors and full-time teammates collaborate on real Indian business deliveries spanning Rs 499 micro fixes through custom CRM architectures.',
      ],
      faqs: [
        {
          q: 'Do I need years of traditional agency experience to apply?',
          a: 'No. Proof that you can ship clean, reliable pages, APIs, automations, or readable technical writing matters far more than job titles.',
        },
        {
          q: 'Are roles strictly based in Mohali?',
          a: 'Our HQ is in Aerocity, Mohali, and selected engineering and content contributors work remotely across India depending on role requirements.',
        },
        {
          q: 'How do I check what stack SAGEDO runs?',
          a: 'We work with TypeScript, React, Tailwind, Node.js, PostgreSQL, Vercel, and structured AI API workflows, focusing on speed, security, and maintainability.',
        },
      ],
      ctaLabel: 'Explore SAGEDO or contact hello@sagedo.in if you have role questions',
      ctaHref: '/contact',
    }),
  },

  '/get-found': {
    title: 'Get Found on Google, Maps & AI Answers | SAGEDO',
    description:
      'Show up when Indian customers search Google, Maps, or AI tools like ChatGPT. SEO, AEO, and GEO execution starting from Rs 499 in Mohali and pan-India.',
    content: buildStructuredGuide({
      h1: 'Get Found on Google Search, Google Maps, and AI Assistants',
      intro:
        'Most local businesses lose ready buyers not because their product is weak, but because their business name, city services, and answers cannot be read cleanly by Google Search or AI assistants. SAGEDO fixes your technical search foundation using three layers: SEO (Search Engine Optimization for Google ranking), AEO (Answer Engine Optimization for direct Q&A snippets), and GEO (Generative Engine Optimization so ChatGPT, Gemini, and Perplexity understand and recommend your services accurately).',
      howItWorks: [
        '<strong>Technical & index crawl audit:</strong> We inspect titles, meta descriptions, canonical links, sitemap health, heading hierarchy, mobile load blocking, and schema markup.',
        '<strong>Local Maps & Business Profile alignment:</strong> For local service businesses, we standardize Name, Address, Phone, categories, service descriptions, and structured LocalBusiness JSON-LD.',
        '<strong>Question-led AEO & GEO content upgrades:</strong> We add real customer questions, clear pricing expectations, and factual entity facts so search engines and AI answers quote accurate information.',
      ],
      timeline:
        'SEO Fix (Rs 499) finishes in 48 hours. Google Business Profile Setup (Rs 2,999) delivers within 48 hours of listing access. Full Visibility Fix combining SEO, AEO, and GEO (Rs 1,500) completes in 72 hours.',
      whatWeNeed: [
        'Your current website URL and Google Business Profile link (if already created).',
        'Top 5 services or products you want to rank for and the exact cities across India you actually serve.',
        'Temporary collaborator permission on Google Search Console or your site repository only if applying technical updates directly.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499.',
        'Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'Google Business Profile: Rs 2,999 | Google Business Profile & SEO / GEO / AEO: Rs 3,999 | SEO / GEO / AEO Maintenance: Rs 2,999/month.',
      ],
      faqs: [
        {
          q: 'What is the difference between SEO, AEO, and GEO?',
          a: 'SEO helps your pages rank in classic search results, AEO structures Q&A blocks for instant featured answers, and GEO ensures AI tools accurately describe your location, offer, and website.',
        },
        {
          q: 'Can SAGEDO help businesses outside Mohali?',
          a: 'Yes. We operate from SCO-38, Mohali, and execute technical SEO, Google Maps, and website visibility upgrades remotely for businesses all over India.',
        },
        {
          q: 'Do you promise instant #1 Google rankings overnight?',
          a: 'No honest team should promise overnight #1 positions. We promise clean technical fundamentals, schema validity, indexable pages, and honest query alignment.',
        },
      ],
      ctaLabel: 'Order the Rs 499 SEO Fix or Rs 1,500 Full Visibility Fix',
      ctaHref: '/orders',
    }),
  },

  '/get-customers': {
    title: 'Websites & WhatsApp Funnels That Convert Visitors | SAGEDO',
    description:
      'Turn mobile clicks into WhatsApp inquiries and booked orders with fast landing pages and WhatsApp Auto-Reply setups from Rs 999.',
    content: buildStructuredGuide({
      h1: 'Get Customers: Fast Pages and Instant WhatsApp Replies',
      intro:
        'Sending traffic to a slow website or leaving a prospect waiting 6 hours for a WhatsApp reply wastes ad spend and word-of-mouth referrals. SAGEDO designs focused customer-capture systems built around how Indian buyers actually inquire on 4G smartphones: clean value clarity above the fold, one-tap WhatsApp or form capture, and immediate automated greeting flows.',
      howItWorks: [
        '<strong>Strip page friction first:</strong> We replace vague headlines with clear offer blocks, transparent starting prices, and simple inquiry steps that work cleanly at 390px mobile width.',
        '<strong>Connect instant WhatsApp Auto-Reply:</strong> Visitors who message after hours get immediate helpful replies answering timings, location, and basic packages before routing to your phone.',
        '<strong>Track inquiries reliably:</strong> Forms and campaign links include clear source tracking and fallback delivery so hot inquiries never disappear silently.',
      ],
      timeline:
        'WhatsApp Auto-Reply Setup (Rs 999) is configured once Meta Business verification clears. Landing pages and Website Design & Development (Rs 10,000) ship in 7 to 10 days; LaunchPad Starter (Rs 15,000) ships in 7 days.',
      extraHtml: `<h2>Why Fast Mobile Pages and Immediate Replies Matter Together</h2>
<p>Indian buyers compare three providers side by side on 4G smartphones. A clear page builds trust in five seconds, while an automated WhatsApp greeting keeps high-intent buyers warm until your team calls back. Fixing both together turns existing search and social traffic into real booked conversations.</p>`,
      whatWeNeed: [
        'Your business WhatsApp number and top 5 frequent questions customers ask before booking.',
        'Your core offers, honest pricing or consultation fee, and working timings.',
        'Preferred follow-up channel (WhatsApp, phone call, or email intake form).',
      ],
      pricing: [
        'WhatsApp Auto-Reply Setup: Rs 999.',
        'Website Design & Development: Rs 10,000 | WhatsApp Automation Bot: Rs 8,000.',
        'LaunchPad Starter: Rs 15,000 | Missed-Call Text-Back & Follow-Up System: Rs 12,999.',
      ],
      faqs: [
        {
          q: 'Why does WhatsApp Auto-Reply depend on Meta verification?',
          a: 'Official automated WhatsApp flows run through Meta Business policies. Once your business manager verification and number link are active, SAGEDO deploys and tests the message tree quickly.',
        },
        {
          q: 'Can I see a draft homepage idea before committing?',
          a: 'Yes. Use our interactive generator at /build-my-site or request a free preview at /free-demo.',
        },
        {
          q: 'Do you run paid ads or also fix the website first?',
          a: 'We always recommend fixing mobile speed and reply speed first so every ad click has a working destination, and we offer Google & Meta Ads Management (Rs 19,999) when ready.',
        },
      ],
      ctaLabel: 'Build a free site draft at /build-my-site or order WhatsApp Setup (Rs 999)',
      ctaHref: '/build-my-site',
    }),
  },

  '/run-smoothly': {
    title: 'Zero-Seat CRMs & AI Workflow Automation | SAGEDO',
    description:
      'Replace messy Excel sheets and expensive per-seat software with custom CRMs and workflow automation built by SAGEDO in Mohali.',
    content: buildStructuredGuide({
      h1: 'Run Smoothly: Custom Workflows and Zero-Seat CRMs',
      intro:
        'As inquiries grow past 10 leads a day, Excel sheets break, follow-ups slip between team members, and off-the-shelf SaaS subscriptions charge painful per-user seat fees every month. SAGEDO builds simple internal dashboards, lead routers, AI workflow audits, and zero-seat CRMs (Customer Relationship Management tools where every staff member works in one shared system with zero per-seat billing).',
      howItWorks: [
        '<strong>Audit daily bottlenecks first:</strong> We map where inquiries enter (forms, calls, WhatsApp, portals), who follows up, and what status steps repeat manually.',
        '<strong>Design clean role views and alerts:</strong> Instead of bloated software menus, your team gets only the exact columns, checklists, status dropdowns, and automatic notifications needed.',
        '<strong>Connect payments, emails, or external APIs cleanly:</strong> Invoices, confirmation emails, order timelines, and weekly digest summaries run reliably in the background.',
      ],
      timeline:
        'AI Workflow Consulting & Audit (Rs 14,999) completes within 5 working days. Sales Automation (Rs 14,999) and Analytics Dashboards (Rs 12,999) ship in 7 to 14 days. Lead Generation & Custom CRM (Rs 30,000) takes 14 to 21 days; Sovereign Revenue Engine (Rs 1,50,000) delivers within 28 calendar days.',
      extraHtml: `<h2>Replacing Spreadsheet Chaos Without Subscription Bloat</h2>
<p>When teams update leads across personal chats and Excel files, callbacks are forgotten and managers lack clear visibility. SAGEDO builds simple, role-specific web portals where leads flow automatically from website forms into clean status stages, reducing manual typing while cutting recurring per-user software costs.</p>`,
      whatWeNeed: [
        'Examples of your current spreadsheets, order stages, or manual status WhatsApp groups.',
        'List of staff roles (for example counselor, dispatch, accounts) and what each role needs to edit or view.',
        'Any existing tools we should integrate with, such as Google Workspace, Resend, Razorpay, or webhook endpoints.',
      ],
      pricing: [
        'AI Workflow Consulting & Audit: Rs 14,999 | Sales Automation: Rs 14,999.',
        'Analytics Dashboard: Rs 12,999 | HR System Setup: Rs 14,999.',
        'Lead Generation & Custom CRM: Rs 30,000 | Sovereign Revenue Engine: Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'What does zero-seat CRM mean?',
          a: 'Traditional cloud CRM tools charge monthly fees per employee login. A custom CRM deployed on your infrastructure lets you add 5 or 50 team members with zero seat tax.',
        },
        {
          q: 'Will my team need months of technical training to use it?',
          a: 'No. We keep layouts plain English and minimal so non-technical staff can update statuses and notes within minutes.',
        },
        {
          q: 'Can existing Excel records be imported cleanly?',
          a: 'Yes. During setup we clean and import your structured customer or lead lists into PostgreSQL tables safely.',
        },
      ],
      ctaLabel: 'Book a free workflow scoping call at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/be-remembered': {
    title: 'Brand Identity, Reviews & Authority Systems | SAGEDO',
    description:
      'Look credible on every search and client referral with consistent brand assets, automated review prompts, and executive presence.',
    content: buildStructuredGuide({
      h1: 'Be Remembered: Credible Branding and Verified Social Proof',
      intro:
        'Before a customer pays you Rs 10,000 or Rs 1,00,000, they search your business name on Google, open your site on a phone, and check whether reviews and brand visuals look real. SAGEDO builds trustworthy identity systems without fake vanity metrics: clean logos, consistent color and typography standards, pitch decks, LinkedIn executive positioning, and honest post-delivery customer review workflows.',
      howItWorks: [
        '<strong>Audit visual and trust consistency:</strong> We check whether your website, Google Maps photos, PDF proposals, and LinkedIn profile present the same clean brand identity.',
        '<strong>Automate post-delivery review invitations honestly:</strong> When orders finish cleanly, satisfied customers receive a polite, spam-free review link to share real feedback without buying fake reviews.',
        '<strong>Polish high-stakes investor or B2B collateral:</strong> Pitch decks, capability documents, and founder profiles are edited by human writers using real facts rather than generic hype.',
      ],
      timeline:
        'Professional Logo Design (Rs 4,999) delivers initial concepts in 48 to 72 hours. LinkedIn Personal Branding (Rs 9,999), Pitch Deck Design (Rs 9,999), and Reputation Management & Review Automation (Rs 9,999) ship in 5 to 10 working days.',
      extraHtml: `<h2>Honest Brand Trust Beats Empty Claims</h2>
<p>Customers spot fake testimonials and generic stock sites immediately. By combining consistent logo typography, clear founder positioning, clean company documentation, and real post-delivery feedback collection, your business builds lasting credibility that converts referrals and higher-ticket inquiries smoothly.</p>`,
      whatWeNeed: [
        'Your core brand story, real achievements or background you can document openly, and any existing logo files.',
        'List of completed project categories or customer feedback channels you want highlighted.',
        'Clear sign-off on tone (formal advisory, friendly consumer, or technical B2B).',
      ],
      pricing: [
        'Brand Starter Combo: Rs 2,999 | Professional Logo Design: Rs 4,999.',
        'Pitch Deck Design: Rs 9,999 | LinkedIn Personal Branding: Rs 9,999.',
        'Reputation Management & Review Automation: Rs 9,999 | LaunchPad Growth: Rs 35,000.',
      ],
      faqs: [
        {
          q: 'Does SAGEDO publish fake reviews or invented client testimonials?',
          a: 'Never. Every review workflow collects genuine feedback directly from verified deliveries and only publishes entries after explicit approval.',
        },
        {
          q: 'Why combine logo and website branding early?',
          a: 'Mismatched templates erode trust quickly. Aligning logo proportions, readable mobile typography, and clear copy from day one makes every Rupee spent on search traffic work harder.',
        },
        {
          q: 'Can you refresh an older logo without losing existing recognition?',
          a: 'Yes. We modernize spacing, vector formats (SVG and PNG), and contrast for mobile dark/light headers while preserving core brand equity.',
        },
      ],
      ctaLabel: 'See Brand Starter and Reputation options on /services',
      ctaHref: '/services',
    }),
  },

  '/stop-the-leaks': {
    title: 'Fix Missed Calls, Slow Pages & Conversion Leaks | SAGEDO',
    description:
      'Stop losing warm leads to unanswered calls, slow mobile pages, broken forms, or security blind spots. Practical fixes starting from Rs 499.',
    content: buildStructuredGuide({
      h1: 'Stop the Leaks: Recover Missed Calls, Speed Up Mobile, Fix Drop-Offs',
      intro:
        'Most revenue leaks happen after the customer has already found you: a phone rings while staff is busy, a mobile hero takes 6 seconds over 4G, a WhatsApp inquiry waits overnight, or a contact form fails quietly. SAGEDO audits and seals these concrete operational leaks without asking you to rebuild your entire business from scratch.',
      howItWorks: [
        '<strong>Measure actual drop-off points:</strong> We test mobile load time, Core Web Vitals (LCP loading speed and CLS layout stability), broken CTAs, and unanswered inquiry windows.',
        '<strong>Install automatic safety nets:</strong> Missed-Call Text-Back & Follow-Up Systems reply cleanly over SMS or WhatsApp when a call cannot be answered right away.',
        '<strong>Harden code, CSP headers, and backups:</strong> For web apps and payment flows, we run technical reviews verifying checkout behavior, route redirects, and security hygiene.',
      ],
      timeline:
        'SEO & Page Speed Audit Fix (Rs 499) delivers within 48 hours. WhatsApp Auto-Reply (Rs 999) depends on Meta verification. Missed-Call Text-Back & Follow-Up System (Rs 12,999) ships in 7 working days; Managed AI Cybersecurity & Risk (Rs 29,999) follows a 7 to 14 day hardening checklist.',
      extraHtml: `<h2>Small Fixes Often Recover More Leads Than Bigger Ad Spend</h2>
<p>Pouring extra ad budget into a leaky funnel simply accelerates wasted clicks. Fixing slow page rendering, unanswered calls, and missing consent-safe analytics plugs immediate revenue leaks first.</p>`,
      whatWeNeed: [
        'Website URL, checkout flow, or business phone workflows currently experiencing drop-offs.',
        'Read access to Google Analytics, Search Console, or Vercel logs if diagnosing web leaks.',
        'Confirmation of backup contact numbers or escalation owners.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499 | WhatsApp Auto-Reply Setup: Rs 999.',
        'Website Maintenance: Rs 1,499 | Missed-Call Text-Back & Follow-Up System: Rs 12,999.',
        'Managed AI Cybersecurity & Risk: Rs 29,999 | Full Stack Plan: Rs 7,999.',
      ],
      faqs: [
        {
          q: 'How can I tell if my website is leaking mobile visitors right now?',
          a: 'Open your site on a mid-range Android phone over mobile data. If text jumps while loading, buttons sit below the screen, or it takes over 3 seconds to read the main offer, visitors leave early.',
        },
        {
          q: 'Do I have to replace my current site to fix missed-call or speed leaks?',
          a: 'Often no. Targeted fixes like image optimization, deferring third-party scripts until user consent, and adding an inquiry auto-reply layer recover lost leads without a full redesign.',
        },
        {
          q: 'Do you test payment and checkout error paths too?',
          a: 'Yes. We verify client-side validation, server amount verification, webhook security, and clean confirmation receipts.',
        },
      ],
      ctaLabel: 'Start with a Rs 499 technical fix or request a site leak check',
      ctaHref: '/free-audit',
    }),
  },

  '/partners': {
    title: 'SAGEDO Partner Network | Digital & Physical Business Partners',
    description:
      'SAGEDO runs the online side of your business while trusted physical partners handle offices, paperwork, and setups. Connect as a partner or find one.',
    content: buildStructuredGuide({
      h1: 'SAGEDO Partner Network: Online Execution Meets Physical Setup',
      intro:
        'SAGEDO builds and runs the online side of your business from Mohali: websites, Google visibility, WhatsApp bots, and custom CRMs. Our partners handle what is physical, like offices, interiors, furniture, offline paperwork, GST documentation, and on-ground setups. Instead of bloated commissions, we connect trusted execution specialists and agencies transparently.',
      howItWorks: [
        '<strong>Path 1 - I need a partner:</strong> If you are launching a clinic, office, retail shop, or manufacturing unit and need reliable physical-world specialists alongside SAGEDO online setup, share your city and requirement.',
        '<strong>Path 2 - I want to partner with SAGEDO:</strong> Offline business consultants, CA/compliance advisors, interior builders, IT hardware vendors, and white-label agencies team up so their clients get fast digital delivery under one accountable roof.',
        '<strong>Consent-first direct coordination:</strong> Submissions save directly into our partner inquiry queue and receive a straightforward human reply from Mohali.',
      ],
      timeline:
        'Partner introductions and agency partnership scope replies go out within 1 to 2 working days over phone, WhatsApp, or email.',
      extraHtml: `<h2>Built on Clear Boundaries Between Digital and Physical Work</h2>
<p>Most new founders need both physical setup help (such as clinic interiors, commercial office fit-outs, GST filings, packaging printing, or IT hardware) and reliable digital infrastructure. Instead of pretending to handle offline construction, SAGEDO delivers software and search execution strictly while connecting mutually verified physical partners transparently across Mohali, Tricity, and pan-India.</p>`,
      whatWeNeed: [
        'Whether you are looking for a trusted partner OR applying to partner with SAGEDO.',
        'Your name, company or service category, city, and direct WhatsApp or email contact.',
        'A concise note describing the physical or white-label digital work involved.',
      ],
      pricing: [
        'There is zero fee to submit a partner inquiry or join the network referral list.',
        'Digital deliveries follow transparent catalog rates starting from Rs 499 micro fixes through Rs 10,000 websites and custom CRM builds.',
      ],
      faqs: [
        {
          q: 'Does SAGEDO charge hidden commission splits on partner referrals?',
          a: 'No. We focus on clean, honest execution partnerships where each side prices and delivers its own scope clearly.',
        },
        {
          q: 'Can digital or creative agencies use SAGEDO for backend technical builds?',
          a: 'Yes. Agencies regularly collaborate with our Mohali engineering team for fast React websites, technical SEO, and automation builds under clear scope agreements.',
        },
        {
          q: 'Are partner companies endorsed blindly without screening?',
          a: 'No. We make direct, context-matched introductions rather than publishing fake directory badges or unverified logos.',
        },
      ],
      ctaLabel: 'Open the interactive Partner Network form on /partners or contact hello@sagedo.in',
      ctaHref: '/contact',
    }),
  },

  '/build-my-site': {
    title: 'Build My Site Free Draft Generator | Preview in Seconds | SAGEDO',
    description:
      'Generate a clean starter website draft for your Indian business free in seconds. Customize layout ideas before ordering production build from Rs 10,000.',
    content: buildStructuredGuide({
      h1: 'Build My Site: Preview a Free Website Draft for Your Business',
      intro:
        'Paying Rs 10,000 to Rs 50,000 for a website before seeing how your own business name, services, and WhatsApp CTA look on a phone creates unnecessary risk. SAGEDO lets you test an interactive AI-assisted site draft right inside your browser so you can judge structure, clarity, and messaging before spending anything.',
      howItWorks: [
        '<strong>Enter your business basics:</strong> Provide your business name, city, industry type, primary service, and WhatsApp or phone CTA preference.',
        '<strong>Preview instant draft structure:</strong> Our generator builds an industry-appropriate headline, service grid, trust highlights, and mobile call-to-action layout.',
        '<strong>Upgrade smoothly if you like the direction:</strong> Take the approved layout straight into Website Design & Development (Rs 10,000) or LaunchPad Starter (Rs 15,000) with custom code, domain, SEO, and speed optimization.',
      ],
      timeline:
        'Browser website draft generation takes under 30 seconds. Full custom production builds ship in 7 to 10 days after brief approval.',
      extraHtml: `<h2>Why Interactive Drafting Reduces Rework Before Coding Begins</h2>
<p>Waiting weeks to see an initial website mockup wastes time when feedback could happen in minutes. Testing layout ideas on /build-my-site clarifies what headlines, service cards, FAQ questions, and WhatsApp calls to action matter most for your customers, making custom Website Design & Development faster and far more predictable.</p>`,
      whatWeNeed: [
        'Your business name, city, and core offering in one or two plain sentences.',
        'Optional: target customer group (consumers, B2B buyers, patients, or students) to tune section emphasis.',
        'Optional: WhatsApp number or email only if you wish to save or request a custom follow-up build.',
      ],
      pricing: [
        'Interactive Site Draft Generator (/build-my-site): Free.',
        'Custom 24-Hour Working Preview (/free-demo): Free.',
        'Production builds when ready: Website Design & Development (Rs 10,000) | LaunchPad Starter (Rs 15,000) | LaunchPad Growth (Rs 35,000).',
      ],
      faqs: [
        {
          q: 'Is the generated draft a generic template screenshot?',
          a: 'No. It formats real layout sections using your business category, copy structure, and contact flow so you can evaluate real mobile readability.',
        },
        {
          q: 'Do I have to enter credit card details to test Build My Site?',
          a: 'No card or upfront payment is required to generate and inspect your draft.',
        },
        {
          q: 'What happens when I convert the draft into a paid website build?',
          a: 'Our Mohali engineering team builds the clean fast React/HTML site on your custom domain with SEO/AEO/GEO metadata, forms, and WhatsApp links tested end-to-end.',
        },
      ],
      ctaLabel: 'Request a custom human-refined 24-hour preview at /free-demo',
      ctaHref: '/free-demo',
    }),
  },

  '/book-call': {
    title: 'Book a Free Discovery Call | SAGEDO Mohali',
    description:
      'Schedule a practical 15-minute discovery call with SAGEDO founder and execution team in Mohali to scope websites, SEO, or custom automation.',
    content: buildStructuredGuide({
      h1: 'Book a Practical Discovery Call With SAGEDO',
      intro:
        'Not sure whether your business needs a Rs 499 SEO Fix, a Rs 10,000 mobile-first website, or a Rs 30,000 custom CRM first? Book a short discovery call with our Mohali team. No pushy sales scripts, no endless slide decks, and straight answers on timeline, scope, and exact pricing from our catalog.',
      howItWorks: [
        '<strong>Pick your date, time slot, and goal:</strong> Enter your preferred schedule and share your business category or current website URL.',
        '<strong>Quick pre-call check on our side:</strong> Before calling you, our team quickly inspects your live website speed or Google profile so we do not waste your first 10 minutes asking basic questions.',
        '<strong>Leave with a concrete step-by-step plan:</strong> We tell you honestly what you can fix yourself, which micro fix solves it fastest, or how a full build works.',
      ],
      timeline:
        'Calls are scheduled in IST during business hours. Booking confirmations save immediately, and follow-up summaries arrive cleanly by email or WhatsApp.',
      extraHtml: `<h2>How to Get the Most Out of Your 15-Minute Discovery Call</h2>
<p>Before our conversation, list your top three customer bottlenecks: for example, not appearing on Google Maps, slow mobile loading, unanswered evening WhatsApp inquiries, or staff forgetting spreadsheet callbacks. Bringing your current website URL or Google profile link allows our Mohali team to give specific, honest guidance immediately during the call without generic pitches or vague retainers.</p>`,
      whatWeNeed: [
        'Your name, email address, and WhatsApp/phone number so we can reach you reliably.',
        'Preferred day/time and short 2-line description of your main challenge.',
        'Optional website or Google Maps link for us to review before the call.',
      ],
      pricing: [
        'First Discovery Call: Free (scheduled online or phone directly with our Mohali delivery desk).',
        'Dedicated AI & Web Growth Audit (written deep-dive report on your SEO, Google Business Profile, and mobile bottlenecks): Rs 1,999.',
        'Strategic Consultation (deep multi-system architecture planning session): Rs 3,499.',
        'Starter fixes if you decide to proceed after your call: SEO Fix Rs 499 | WhatsApp Auto-Reply Setup Rs 999.',
      ],
      faqs: [
        {
          q: 'Will I speak to a high-pressure telemarketer?',
          a: 'No. You speak directly with execution staff in Mohali who build sites, visibility setups, and automations every day.',
        },
        {
          q: 'What if I prefer WhatsApp text over a scheduled phone call?',
          a: 'You can message +91 6284925684 on WhatsApp or ask Bruno in our chat widget anytime without scheduling a formal call.',
        },
        {
          q: 'Can existing SAGEDO customers book a scope check too?',
          a: 'Yes, though active order updates and checklists are also visible anytime in /orders and the /app Orders tab.',
        },
      ],
      ctaLabel: 'Browse fixed-price starter packages while preparing for your call',
      ctaHref: '/services',
    }),
  },

  '/locations': {
    title: 'Service Locations Across India | Mohali HQ | SAGEDO',
    description:
      'Based at SCO-38 Aerocity, Mohali, SAGEDO serves Chandigarh, Panchkula, Zirakpur, Ludhiana, and businesses across India remotely.',
    content: buildStructuredGuide({
      h1: 'SAGEDO Locations: Based in Mohali, Serving India Remotely',
      intro:
        'Our headquarters is located at SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306. From the Chandigarh Tricity hub (Mohali, Chandigarh, Panchkula, Zirakpur) and industrial belts like Ludhiana, we serve businesses across Mumbai, Delhi NCR, Bengaluru, Hyderabad, Pune, Jaipur, and smaller towns remotely over WhatsApp, calls, and shared staging links.',
      howItWorks: [
        '<strong>Zero fake local-office claims:</strong> Unlike directories that invent virtual office addresses in 20 cities, we work transparently out of one real Mohali studio and deliver online across India.',
        '<strong>Local + pan-India visibility setup:</strong> Whether your buyers walk into a Mohali clinic, search for factories in Ludhiana, or order consulting remotely from Mumbai, we tune city keywords and Google Maps schema accurately.',
        '<strong>Dedicated city pages for core regional markets:</strong> Explore specific technical breakdowns for <a href="/custom-crm-development-chandigarh">Chandigarh</a>, <a href="/custom-crm-development-ludhiana">Ludhiana</a>, <a href="/custom-crm-development-panchkula">Panchkula</a>, <a href="/ai-automation-agency-zirakpur">Zirakpur</a>, and remote pan-India setups.',
      ],
      timeline:
        'Remote onboarding begins the same working day. Micro SEO fixes take 48 hours; Google Business Profile work ships in 48 hours; websites ship in 7 to 10 days nationwide.',
      extraHtml: `<h2>Pan-India Delivery Without Metro Overhead</h2>
<p>Because website architecture, technical SEO, Google Business Profile optimization, WhatsApp automation, and custom CRMs run online, businesses across Mumbai, Pune, Bengaluru, Hyderabad, Delhi NCR, Jaipur, and industrial hubs get direct Mohali engineering precision with clear IST schedules, shared staging URLs, and uniform catalog pricing.</p>`,
      whatWeNeed: [
        'Your actual physical business address (or verified service-area towns) so Google Maps guidelines are strictly respected.',
        'Preferred contact language (English-first documentation and deliverables) and working hours.',
        'Primary city market or national audience goals.',
      ],
      pricing: [
        'All cities receive identical transparent pricing with zero metro markups.',
        'SEO Fix: Rs 499 | Google Business Profile: Rs 2,999 | Website Design & Development: Rs 10,000 | Lead Generation & Custom CRM: Rs 30,000.',
      ],
      faqs: [
        {
          q: 'Can Tricity founders meet the team or coordinate in real time?',
          a: 'Yes. Founders in Mohali, Chandigarh, Panchkula, and Zirakpur share the exact IST timezone and can coordinate directly with SCO-38 Aerocity, Mohali.',
        },
        {
          q: 'How smoothly does remote delivery work for Mumbai, Bengaluru, or Hyderabad companies?',
          a: 'All code, designs, staging links, and Razorpay or WhatsApp integrations are deployed online with screen walkthroughs and shared activity logs.',
        },
        {
          q: 'Does SAGEDO create virtual fake Google Maps pins in cities where I have no office?',
          a: 'Never. Creating unverified address pins violates Google guidelines and leads to listing suspension; we configure legitimate service areas properly.',
        },
      ],
      ctaLabel: 'Request a local search or website preview at /free-demo',
      ctaHref: '/free-demo',
    }),
  },

  '/wall-of-fame': {
    title: 'Wall of Fame & Verified Customer Feedback | SAGEDO',
    description:
      'Read verified post-delivery customer feedback approved manually by SAGEDO, or learn how every review is verified before publication.',
    content: buildStructuredGuide({
      h1: 'Wall of Fame: Verified Feedback From Real SAGEDO Orders',
      intro:
        'The SAGEDO Wall of Fame is built on one rule: we never invent testimonials, star ratings, or fake logos. Every feedback note displayed here is manually reviewed and approved after a real delivery, or remains transparently blank while new verified reviews come in. We do not publish private client names or order amounts without explicit consent.',
      howItWorks: [
        '<strong>Order completes in production:</strong> When an order is marked delivered in our admin workflow, the customer receives one polite email link to share honest feedback.',
        '<strong>Human moderation prevents spam or fake hype:</strong> Entries remain private until manually approved by SAGEDO staff, ensuring zero auto-published junk or fabricated five-star quotes.',
        '<strong>Honest empty state over false claims:</strong> When a category has fewer approved entries, we explain our process transparently instead of stuffing filler text.',
      ],
      timeline:
        'Customers can submit feedback immediately upon delivery, and verified entries appear once reviewed in Mohali.',
      extraHtml: `<h2>Why Transparency Matters More Than Vanity Badges</h2>
<p>Many Indian service websites fill pages with generic stock headshots and unverified performance percentages. SAGEDO refuses fabricated claims. Every approved entry displayed here originates from an actual order verified in our delivery loop, while prospective clients can evaluate real speed, published pricing in shared/pricing.ts, and live functional previews firsthand before paying.</p>`,
      whatWeNeed: [
        'Customers who placed an order can share what problem they came with, what was delivered, and where we can improve.',
        'Prospective clients can evaluate our live site speed, transparent catalog pricing, and working 24-hour preview before spending anything.',
      ],
      pricing: [
        'Submitting feedback is free and open to every delivered customer via the /feedback portal or link inside your completion email.',
        'Test our execution quality firsthand with zero heavy upfront risk using our free /build-my-site draft generator or a Rs 499 SEO Fix.',
        'Browse full transparent catalog pricing across starter fixes, Google Business setup, websites, and CRMs at /services.',
      ],
      faqs: [
        {
          q: 'Why does SAGEDO keep client names and exact order values off public marketing pages?',
          a: 'Customer privacy and honest NDA respect matter more than borrowed logos. We let working previews and clean architecture speak for themselves.',
        },
        {
          q: 'How can a past SAGEDO client leave an entry?',
          a: 'Delivered customers receive a link to /feedback in their completion email, or can open the Wall of Fame section inside the /app More tab.',
        },
        {
          q: 'Are negative or constructive suggestions welcome too?',
          a: 'Yes. Honest customer feedback directly drives product fixes and clearer checklists.',
        },
      ],
      ctaLabel: 'Test our execution firsthand with a free 24-hour preview at /free-demo',
      ctaHref: '/free-demo',
    }),
  },

  '/b2b-lead-generation-systems': {
    title: 'B2B Lead Generation & Zero-Seat CRM Systems India | SAGEDO',
    description:
      'Capture B2B inquiries cleanly with fast landing pages, WhatsApp intake flows, and zero-seat custom CRMs built in Mohali for Indian teams.',
    content: buildStructuredGuide({
      h1: 'B2B Lead Generation Systems & Zero-Seat CRM Pipelines',
      intro:
        'B2B sales cycles in India rarely close on the first website click. Buyers check product specs, request price quotations, compare supplier reliability, and follow up on WhatsApp or phone calls over days or weeks. SAGEDO builds structured B2B intake systems combining fast capability websites, instant inquiry routing, and custom CRMs (Customer Relationship Management dashboards without monthly per-seat fees).',
      howItWorks: [
        '<strong>Replace generic Contact Us pages with structured RFQ intake:</strong> Collect company name, order quantity or requirement scope, timeline, and city clearly in under 30 seconds on mobile.',
        '<strong>Route leads cleanly without manual spreadsheet copying:</strong> Every web form and WhatsApp inquiry creates a tracked database record with owner assignment and automatic acknowledgment.',
        '<strong>Connect search visibility for high-intent B2B terms:</strong> Structure capability pages and FAQ schemas so procurement heads find you via Google Search and AI search tools.',
      ],
      timeline:
        'Lead Generation & Custom CRM (Rs 30,000) ships in 14 to 21 working days. LaunchPad Growth (Rs 35,000) completes in 14 days, and Sovereign Revenue Engine (Rs 1,50,000) deploys end-to-end within 28 calendar days.',
      extraHtml: `<h2>Designing B2B Inquiry Capture Around Real Buyer Behavior</h2>
<p>Industrial procurement managers, clinic directors, and corporate buyers check credibility first: verified GST/company identity, real capabilities, honest timelines, and rapid communication. Combining focused B2B pages with zero-seat CRM tracking ensures every RFQ gets fast, accountable follow-up without paying per sales user every month.</p>`,
      whatWeNeed: [
        'Your key B2B service lines, minimum order or project parameters, and quotation workflow.',
        'Lead fields your sales or estimation engineers need before quoting.',
        'Team email or WhatsApp endpoints for immediate new-lead alerts.',
      ],
      pricing: [
        'Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'Lead Generation & Custom CRM: Rs 30,000 | Sales Automation: Rs 14,999.',
        'LaunchPad Growth: Rs 35,000 | Sovereign Revenue Engine: Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'Why build a custom CRM instead of paying per seat on global SaaS tools?',
          a: 'Once a team crosses 8 to 15 sales or engineering reps, per-seat SaaS renewals cost more every year than building a custom zero-seat pipeline fitted strictly to your workflow.',
        },
        {
          q: 'Can the system distinguish retail inquiries from serious bulk or enterprise buyers?',
          a: 'Yes. Qualification dropdowns and tagging rules let your team prioritize high-value requirements automatically.',
        },
        {
          q: 'Does SAGEDO fabricate fake B2B traffic guarantees?',
          a: 'No. We build high-converting intake pages, clean technical SEO, and measurable tracking so every prospect who arrives is captured reliably.',
        },
      ],
      ctaLabel: 'Discuss your B2B workflow on a free discovery call at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/custom-crm-development-chandigarh': {
    title: 'Custom CRM Development for Chandigarh | Mohali HQ | SAGEDO',
    description:
      'Zero-seat custom CRM and lead automation software for Chandigarh businesses, built nearby in Aerocity Mohali with transparent fixed pricing.',
    content: buildStructuredGuide({
      h1: 'Custom CRM Development Serving Chandigarh Businesses',
      intro:
        'Businesses operating across Chandigarh Sectors 17, 34, 8, Industrial Area Phases 1 and 2, and IT Park face rising per-user fees whenever coaching teams, clinics, real estate offices, or B2B distributors expand. Based minutes away at SCO-38, Aerocity, Mohali, SAGEDO designs custom CRMs (Customer Relationship Management systems with zero monthly per-seat tax) fitted cleanly to Chandigarh workflows.',
      howItWorks: [
        '<strong>Map your real Chandigarh team workflow:</strong> Identify how counselors, receptionists, or field sales staff log phone calls, WhatsApp chats, and walk-in visits today.',
        '<strong>Build one clean pipeline everyone opens smoothly on phone or desktop:</strong> Track stages from New Inquiry through Quoted, Follow-up Due, Confirmed, and Delivered.',
        '<strong>Automate customer confirmation and reminder emails:</strong> Keep follow-ups consistent without forcing staff into complex enterprise menus.',
      ],
      timeline:
        'Sales Automation (Rs 14,999) deploys in 7 to 10 days. Lead Generation & Custom CRM (Rs 30,000) ships in 14 to 21 days. Full multi-workflow systems (Sovereign Revenue Engine, Rs 1,50,000) complete in 28 calendar days.',
      extraHtml: `<h2>Why Chandigarh Teams Choose Zero-Seat Custom CRMs Over Global SaaS</h2>
<p>Off-the-shelf CRM subscriptions quickly multiply monthly expenses as soon as counseling desks, sales reps, and managers need logins, while 80 percent of menus sit unused. Building custom CRM pipelines from nearby Aerocity, Mohali gives Chandigarh coaching academies, clinics, distributors, and service companies exact workflow stages, automatic reminders, mobile views, and zero per-seat monthly renewal traps.</p>`,
      whatWeNeed: [
        'Sample of your current inquiry register, spreadsheet columns, or counselor call statuses.',
        'Number of team roles requiring dashboard access and notification triggers.',
        'Domain or hosting preference where the private CRM portal will live.',
      ],
      pricing: [
        'AI Workflow Consulting & Audit (map bottlenecks and seat-fee savings clearly): Rs 14,999.',
        'Sales Automation (automated reminders, routing, and inquiry follow-up rules): Rs 14,999.',
        'Lead Generation & Custom CRM (zero-seat custom database and status board): Rs 30,000.',
        'Sovereign Revenue Engine (full end-to-end automation, custom web architecture, + CRM): Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'Does SAGEDO have a separate office inside Chandigarh Sectors?',
          a: 'Our HQ is nearby at SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, allowing close regional coordination across Chandigarh Tricity.',
        },
        {
          q: 'Can existing Excel sheets from our Sector 34 or Industrial Area office be migrated?',
          a: 'Yes. We clean duplicate columns and import structured customer contacts safely during launch.',
        },
        {
          q: 'Are there per-staff licensing fees after delivery?',
          a: 'No. Zero-seat architecture means adding counselors or sales staff later incurs zero seat-license penalty.',
        },
      ],
      ctaLabel: 'Book a free Chandigarh CRM scoping call at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/custom-crm-development-ludhiana': {
    title: 'Custom CRM & ERP Workflows for Ludhiana | Remote from Mohali | SAGEDO',
    description:
      'Built remotely from Mohali for Ludhiana manufacturers, textile units, traders, and dealers. Track RFQs, dispatch orders, and follow-ups with zero seat fees.',
    content: buildStructuredGuide({
      h1: 'Custom CRM & Dealer Systems Serving Ludhiana Industry Remotely',
      intro:
        'Ludhiana manufacturers, hosiery and garment suppliers, auto-component makers, cycle parts wholesalers, and machine tool distributors handle hundreds of dealer price inquiries, sample dispatches, and repeat wholesale orders every month. Operating remotely from Mohali, SAGEDO builds practical custom CRMs (Customer Relationship Management systems) and order dashboards tailored to B2B wholesale pipelines without recurring per-seat SaaS costs.',
      howItWorks: [
        '<strong>Digitize WhatsApp and phone dealer inquiries:</strong> Capture GST buyer details, product codes, quantity tiers, and dispatch deadlines in one searchable queue.',
        '<strong>Automate instant quotation follow-ups:</strong> Flag pending sample approvals and repeat reorder reminders automatically so dealer leads do not go cold.',
        '<strong>Keep dashboards simple enough for plant and floor managers:</strong> Clean status buttons work fast on low-bandwidth mobile connections.',
      ],
      timeline:
        'AI Workflow Consulting & Audit (Rs 14,999) finishes in 5 working days. Lead Generation & Custom CRM (Rs 30,000) delivers in 14 to 21 days. Full custom dealer portals under Sovereign Revenue Engine (Rs 1,50,000) ship in 28 calendar days.',
      extraHtml: `<h2>Built Remotely From Mohali for Ludhiana Manufacturing & Wholesale Workflows</h2>
<p>From focal points to industrial clusters, Ludhiana suppliers rely on rapid price quoting, sample follow-ups, repeat dealer billing tracking, and dependable dispatch communication. A lightweight custom web CRM centralizes dealer inquiries arriving via website forms and WhatsApp into one mobile-friendly board accessible to founders, dispatch clerks, and sales representatives without per-user license charges.</p>`,
      whatWeNeed: [
        'Your inquiry fields, product/SKU structure, and sample/payment confirmation stages.',
        'Decision-maker contact in Ludhiana for quick weekly WhatsApp or screen-share checkpoints during the build.',
        'Existing Excel buyer sheets only if historical client and quote import is required at launch.',
      ],
      pricing: [
        'Website Design & Development (fast mobile product & RFQ showcase built for B2B buyers): Rs 10,000.',
        'Lead Generation & Custom CRM (dealer, sample, and dispatch follow-up tracking): Rs 30,000.',
        'Analytics Dashboard (real-time order, quote, and inventory status tracking): Rs 12,999.',
        'Sovereign Revenue Engine (complete factory digital presence + custom B2B workflow): Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'Is SAGEDO physically located in Ludhiana?',
          a: 'No. SAGEDO operates from SCO-38, Aerocity, Mohali, and delivers remotely to Ludhiana businesses via screen shares, WhatsApp, and phone reviews.',
        },
        {
          q: 'Can this integrate with WhatsApp alerts for factory owners?',
          a: 'Yes. High-priority wholesale RFQs and daily status digests can notify owners automatically.',
        },
        {
          q: 'Do wholesale buyers need to install heavy software?',
          a: 'No. Everything runs securely in a fast mobile browser.',
        },
      ],
      ctaLabel: 'Schedule a remote workflow walkthrough at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/custom-crm-development-panchkula': {
    title: 'Custom CRM Development for Panchkula | Mohali HQ | SAGEDO',
    description:
      'Custom zero-seat CRMs and appointment automation for Panchkula businesses, delivered by SAGEDO from nearby Aerocity, Mohali.',
    content: buildStructuredGuide({
      h1: 'Custom CRM Development Serving Panchkula Businesses',
      intro:
        'Clinics, coaching hubs, consultancies, and regional distributors in Panchkula and Pinjore-Kalka corridors frequently outgrow WhatsApp broadcast lists and messy notebooks, yet reject expensive CRMs designed for large San Francisco call centers. Just across the Tricity ring in Aerocity, Mohali, SAGEDO builds compact, easy-to-use zero-seat CRMs designed around real Indian office teams.',
      howItWorks: [
        '<strong>Consolidate scattered inquiries cleanly:</strong> Pull website submissions, Google Maps calls, and WhatsApp inquiries into one unified patient or client timeline.',
        '<strong>Set simple ownership and follow-up timers:</strong> Managers see pending callbacks clearly without chasing staff manually.',
        '<strong>Protect data access cleanly:</strong> Role-based authentication ensures private customer phone numbers stay restricted to authorized logins.',
      ],
      timeline:
        'WhatsApp Auto-Reply (Rs 999) + SEO Fix (Rs 499) start immediately. Custom CRMs (Rs 30,000) ship in 14 to 21 working days with full walkthrough support.',
      extraHtml: `<h2>Replacing Scattered Phone Logs for Panchkula Clinics, Offices & Consultants</h2>
<p>Growing service teams across Sectors 5, 11, 20, MDC, and Industrial Area Phase I and II in Panchkula lose hours sorting missed phone inquiries across registers and WhatsApp chats. SAGEDO delivers a clean zero-seat custom CRM from nearby Aerocity, Mohali so front-desk staff log client notes, appointment dates, and callback tasks cleanly with automatic email confirmation and zero recurring per-seat SaaS fees.</p>`,
      whatWeNeed: [
        'Brief overview of your Panchkula customer journey from first inquiry or walk-in through final booking or sale.',
        'Key fields your front desk captures on every new patient, student, or buyer inquiry.',
        'Admin and staff access requirements so every counselor or desk coordinator gets clean permissions.',
      ],
      pricing: [
        'WhatsApp Auto-Reply Setup (greeting + instant inquiry capture after Meta verification): Rs 999.',
        'Sales Automation (lead follow-ups and appointment reminders): Rs 14,999.',
        'Lead Generation & Custom CRM (unlimited staff seats in your own workflow database): Rs 30,000.',
        'LaunchPad Growth (complete business web platform): Rs 35,000 | Sovereign Revenue Engine: Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'Where is the SAGEDO team based for Panchkula clients?',
          a: 'We operate from SCO-38, Mohali City Centre, Aerocity, Mohali, working seamlessly across the Panchkula-Mohali-Chandigarh Tricity area.',
        },
        {
          q: 'Can front-desk staff learn the system quickly?',
          a: 'Yes. Layouts use plain labels, minimal dropdowns, and fast mobile views rather than complex SaaS clutter.',
        },
        {
          q: 'Can we start small with just Google Maps visibility and WhatsApp first?',
          a: 'Yes. Many Tricity businesses start with Rs 2,999 Google Business Profile or Rs 999 WhatsApp Auto-Reply before adding custom CRM software.',
        },
      ],
      ctaLabel: 'Book a discovery call at /book-call or start with Rs 999 WhatsApp setup',
      ctaHref: '/book-call',
    }),
  },

  '/ai-automation-agency-zirakpur': {
    title: 'AI Automation & Websites for Zirakpur | Mohali HQ | SAGEDO',
    description:
      'AI chat assistants, WhatsApp auto-replies, Maps visibility, and custom websites for Zirakpur businesses, built right next door in Aerocity, Mohali.',
    content: buildStructuredGuide({
      h1: 'AI Automation & Digital Systems Serving Zirakpur Businesses',
      intro:
        'Businesses along Zirakpur VIP Road, Patiala Road, and Airport Road corridors (from hospitality venues and clinics to builders and retail showrooms) compete intensely on response speed when customers search on Google Maps or message late at night. Right next door at SCO-38, Aerocity, Mohali, SAGEDO sets up practical AI websites, automated WhatsApp replies, and custom intake pipelines.',
      extraHtml: `<h2>Practical AI Execution Next Door to Airport Road & Zirakpur</h2>
<p>Customers comparing Zirakpur businesses rarely wait until 10 AM next morning for a callback. Combining accurate Google Business Profile optimization, fast 4G web pages, structured FAQs, and compliant WhatsApp greeting flows turns evening searches into organized next-day bookings.</p>`,
      howItWorks: [
        '<strong>Capture after-hours mobile traffic automatically:</strong> Instant WhatsApp greetings and AI chat FAQ helpers collect visitor requirements while your team rests.',
        '<strong>Strengthen hyperlocal search clarity:</strong> Clean local SEO, AEO (Answer Engine Optimization), and Google Business Profile categorization bring nearby Airport Road and Tricity searches to your listing.',
        '<strong>Route hot leads with clean status tracking:</strong> Staff see every new booking, callback note, and service checklist in one simple portal.',
      ],
      timeline:
        'SEO Fix (Rs 499) and Google Business Profile Setup (Rs 2,999) finish in 48 hours. Custom websites (Rs 10,000) ship in 7 to 10 days; AI Website Chatbots (Rs 9,999) and Sales Automation (Rs 14,999) deliver in 7 to 14 days.',
      whatWeNeed: [
        'Your core Zirakpur business category, timings, location pin, and common customer questions.',
        'WhatsApp number and email for instant inquiry delivery.',
        'Any current site links or brochures we should turn into clean web copy.',
      ],
      pricing: [
        'SEO Fix: Rs 499 | WhatsApp Auto-Reply Setup: Rs 999 | Google Business Profile: Rs 2,999.',
        'Website Design & Development: Rs 10,000 | AI Website Chatbot: Rs 9,999.',
        'Sales Automation: Rs 14,999 | LaunchPad Starter: Rs 15,000.',
      ],
      faqs: [
        {
          q: 'How close is SAGEDO to Zirakpur?',
          a: 'Our headquarters is in Aerocity, Mohali (SCO-38, Mohali City Centre), just minutes along Airport Road from Zirakpur, while delivery stays fast and digital.',
        },
        {
          q: 'What does an AI Website Chatbot actually answer without making up prices?',
          a: 'It is strictly configured with your approved pricing list, timings, location, and handoff rules so it captures leads safely and routes edge cases to your human staff.',
        },
        {
          q: 'Do you lock my website domain or business listing under your account?',
          a: 'Never. Everything stays registered in your business ownership.',
        },
      ],
      ctaLabel: 'Request a free 24-hour preview for your Zirakpur business at /free-demo',
      ctaHref: '/free-demo',
    }),
  },

  '/blog/how-i-built-digital-ecosystem-jute-manufacturer-5-days': {
    title: 'How a 5-Day Digital System Works for Indian Manufacturers | SAGEDO',
    description:
      'Step-by-step workflow showing how an Indian manufacturing unit moves from zero digital presence to a website, catalogue, and B2B inquiry flow in 5 days.',
    content: buildStructuredGuide({
      h1: 'How to Build a B2B Digital Presence for an Indian Manufacturer in 5 Days',
      intro:
        'Traditional manufacturing businesses across Punjab and India often produce export-grade goods while relying solely on phone calls and word of mouth. If a procurement manager searches their product on Google or ChatGPT today, nothing appears. This practical breakdown walks through the exact 5-day workflow we use at SAGEDO (Mohali HQ, serving manufacturers across India remotely) to take a factory online cleanly without halting production.',
      howItWorks: [
        '<strong>Day 1 - Product catalog and buyer intake audit:</strong> Gather product photos, MOQ rules, size/GSM specs, and GST export readiness from a 20-minute factory call.',
        '<strong>Day 2 - Fast B2B mobile layout and RFQ form:</strong> Draft clear capability pages with downloadable spec structure and one-tap WhatsApp/email RFQ (Request for Quotation) capture.',
        '<strong>Day 3 - SEO, AEO, and GEO technical setup:</strong> Configure clean semantic headings, Organization and Product schemas, and plain-English answers so search engines and AI bots index exact factory capabilities.',
        '<strong>Day 4 - Google Business Profile & trust signals:</strong> Standardize factory location pins, hours, manufacturing process notes, and inquiry notifications.',
        '<strong>Day 5 - Mobile speed test and clean handover:</strong> Verify every form and WhatsApp button on 4G mobile devices before publishing.',
      ],
      timeline:
        'A focused LaunchPad Starter showcase (Rs 15,000) or Custom Website (Rs 10,000) follows an aggressive 5 to 10 day sprint once product details and photographs are shared.',
      whatWeNeed: [
        '10 to 15 clean phone photos of finished goods, workshop machinery, or packaging.',
        'List of product categories, minimum order sizes, and shipping coverage across India.',
        'One sales desk phone and WhatsApp contact to receive incoming inquiries.',
      ],
      pricing: [
        'Website Design & Development: Rs 10,000.',
        'Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'LaunchPad Starter: Rs 15,000 | Lead Generation & Custom CRM: Rs 30,000.',
      ],
      faqs: [
        {
          q: 'Do factory teams need technical expertise to update product specs later?',
          a: 'No. Pages are built cleanly with straightforward maintenance options (Website Maintenance Rs 1,499) or simple editable structures.',
        },
        {
          q: 'Can SAGEDO build systems for factories outside Punjab too?',
          a: 'Yes. Based in Mohali, we work remotely with manufacturers across Ludhiana, Surat, Morbi, Jaipur, Delhi NCR, and pan-India.',
        },
        {
          q: 'Should we spend on ads immediately on Day 5?',
          a: 'Start by verifying organic Maps, buyer WhatsApp workflows, and site clarity first before adding paid ad budgets.',
        },
      ],
      ctaLabel: 'See our Manufacturing & Wholesale vertical guide or order LaunchPad Starter',
      ctaHref: '/industries/manufacturers-wholesalers',
    }),
  },

  '/blog/how-much-website-cost-india-2026': {
    title: 'How Much Does a Business Website Cost in India in 2026? | SAGEDO',
    description:
      'Honest website pricing guide in India for 2026 comparing freelancers, agencies, and fixed-price AI + human builds starting from Rs 10,000.',
    content: buildStructuredGuide({
      h1: 'How Much Does a Website Cost in India in 2026? An Honest Breakdown',
      intro:
        'Indian founders asking how much a business website costs receive confusing quotes ranging from Rs 3,000 to Rs 3,00,000 with zero clarity on what changes between tiers. This guide explains the real cost layers (domain and hosting, design architecture, mobile speed, technical SEO (Search Engine Optimization), AEO (Answer Engine Optimization), and WhatsApp/CRM integration) alongside SAGEDO published prices so you never overpay.',
      howItWorks: [
        '<strong>Why ultra-cheap templates cost more later:</strong> A Rs 3,000 copied template often breaks on mobile screens, carries zero search schema, and drops off the moment you need custom forms.',
        '<strong>Why traditional agency retainers inflate quotes:</strong> Big offices, multiple account managers, and slow email chains add overhead unrelated to your actual code.',
        '<strong>What clean fixed pricing looks like:</strong> At SAGEDO in Mohali, prices match exact technical scope, starting at Rs 499 to fix an existing site, Rs 10,000 for custom Website Design & Development, and Rs 15,000 to Rs 50,000 for LaunchPad suites.',
      ],
      timeline:
        'Website Design & Development (Rs 10,000) ships in 7 to 10 working days. LaunchPad Starter (Rs 15,000) ships in 7 days, and LaunchPad Growth (Rs 35,000) delivers in 14 days.',
      whatWeNeed: [
        'Number of service or product pages required and whether online payments or booking forms are needed.',
        'Your core domain preference (around Rs 800 to Rs 1,200/year paid directly to your registrar so you keep ownership).',
        'Logo, photos, and business brief shared via WhatsApp or the free preview form.',
      ],
      pricing: [
        'SEO Fix (audit + fix on existing site): Rs 499 | Full Visibility Fix: Rs 1,500.',
        'Website Design & Development: Rs 10,000 | LaunchPad Starter: Rs 15,000.',
        'LaunchPad Growth: Rs 35,000 | LaunchPad Scale: Rs 50,000 | Mobile App Development: Rs 75,000.',
      ],
      faqs: [
        {
          q: 'Are domain registration fees hidden inside SAGEDO build prices?',
          a: 'We recommend purchasing your domain directly in your own registrar account so legal ownership stays 100% yours from day one.',
        },
        {
          q: 'Can I preview my site layout before paying Rs 10,000 or Rs 15,000?',
          a: 'Yes. Generate a free draft at /build-my-site or request a custom 24-hour preview at /free-demo first.',
        },
        {
          q: 'What ongoing maintenance options exist after launch?',
          a: 'You only need maintenance if you want hands-off updates: Website Maintenance is Rs 1,499 and SEO / GEO / AEO Maintenance is Rs 2,999.',
        },
      ],
      ctaLabel: 'Generate a free draft of your website at /build-my-site',
      ctaHref: '/build-my-site',
    }),
  },

  '/blog/5-things-after-gst-registration': {
    title: '5 Practical Digital Steps Right After GST Registration | SAGEDO',
    description:
      'Checklist for newly registered Indian businesses after GST: domain ownership, business email, Google Business Profile, mobile site, and WhatsApp.',
    content: buildStructuredGuide({
      h1: '5 Practical Things to Set Up Right After GST Registration in India',
      intro:
        'Getting your GST certificate makes your business legally ready to invoice, yet most new founders hit a quiet wall during Week 2 when buyers, distributors, or bank managers look them up online and find nothing. Setting up five simple, low-cost foundations right after registration builds instant credibility on Google and WhatsApp.',
      howItWorks: [
        '<strong>1. Lock your clean domain name (.in or .com) under your own email:</strong> Never let a third-party agency hold your domain login.',
        '<strong>2. Configure professional business email (you@yourcompany.in):</strong> Quotations from a branded domain inspire noticeably stronger B2B trust than free personal Gmail IDs.',
        '<strong>3. Verify your Google Business Profile cleanly:</strong> Use your exact registered name and real Mohali or pan-India address to appear on Google Maps.',
        '<strong>4. Launch a fast mobile website with GST/location clarity:</strong> Include your real offerings, plain FAQ, and one-tap inquiry capture.',
        '<strong>5. Set up structured WhatsApp auto-replies:</strong> Greet incoming customers automatically with hours and inquiry next steps.',
      ],
      timeline:
        'Business Email Setup (Rs 1,999), Google Business Profile (Rs 2,999), and MSME/Trademark support workflows launch in 2 to 7 working days cleanly in sequence.',
      extraHtml: `<h2>Why Digital Credibility Must Follow Legal Registration Immediately</h2>
<p>When new suppliers, institutional clients, or marketplace verification teams check a newly GST-registered business, finding an active custom domain, branded email, verified Google Maps entry, and clean one-tap inquiry site reduces hesitation right away.</p>`,
      whatWeNeed: [
        'Copy of your registered business trade name and city address details.',
        'Preferred domain options (we help check clean availability) and phone contact.',
        'List of core services or products for your starter website and Google listing.',
      ],
      pricing: [
        'Brand Starter Combo: Rs 2,999 | Legal Foundation Combo: Rs 3,999.',
        'Business Email Setup: Rs 1,999 | Google Business Profile: Rs 2,999.',
        'Website Design & Development: Rs 10,000 | Complete Business Launchpad Combo: Rs 19,999.',
      ],
      faqs: [
        {
          q: 'Should a newly GST-registered business build an expensive mobile app right away?',
          a: 'Usually no. Start with domain, business email, Google Maps, WhatsApp reply clarity, and a fast mobile website first.',
        },
        {
          q: 'Can SAGEDO help with MSME registration and Trademark filing coordination too?',
          a: 'Yes. MSME Registration (Rs 1,999), GST Registration (Rs 2,499), and Trademark Filing (Rs 4,999) are listed transparently in our catalog.',
        },
        {
          q: 'How fast can I get started if my budget is tight in month one?',
          a: 'Start with free tools like /build-my-site or targeted fixes like SEO Fix (Rs 499) and WhatsApp Auto-Reply Setup (Rs 999).',
        },
      ],
      ctaLabel: 'Explore Launch Combos and Startup Packs on /services',
      ctaHref: '/services',
    }),
  },

  '/blog/google-business-profile-setup-guide-india': {
    title: 'Google Business Profile Setup Guide for Indian Businesses | SAGEDO',
    description:
      'Step-by-step guide to verifying and optimizing your Google Business Profile in India without suspension risks. Done-for-you setup at Rs 2,999.',
    content: buildStructuredGuide({
      h1: 'Google Business Profile Setup Guide for Indian Businesses (2026)',
      intro:
        'When someone nearby searches on Google Search or Maps for a clinic, coaching institute, shop, or B2B supplier, the Map Pack determines who gets the first phone call. Yet many Indian businesses get suspended or ignored because their listing name contains spam keywords, their address rules violate guidelines, or their profile sits incomplete. Here is the clean way to verify and optimize it.',
      howItWorks: [
        '<strong>1. Match exact signboard Name, Address, and Phone (NAP):</strong> Never stuff extra city keywords into your business title; Google suspends listings for keyword stuffing.',
        '<strong>2. Choose Office vs Service-Area mode honestly:</strong> Shops and clinics with signboards list full addresses; home-based or remote services configure legitimate Service Areas properly.',
        '<strong>3. Pick precise primary and secondary categories:</strong> Exact primary categorization matters more than writing a long vague summary.',
        '<strong>4. Upload real unedited photos, timings, services, and plain FAQs:</strong> Clear storefront or team work photos give both Google bots and human callers confidence.',
        '<strong>5. Connect your mobile-ready landing page with LocalBusiness schema:</strong> Reinforce your listing location in structured JSON-LD code.',
      ],
      timeline:
        'When ordered through SAGEDO, Google Business Profile Optimization (Rs 2,999) completes within 48 hours of listing access (video verification with Google itself follows Google timeline). Full GBP + SEO/GEO/AEO setup (Rs 3,999) completes in 48 to 72 hours.',
      whatWeNeed: [
        'Exact legal/signboard business name, city, and primary Indian phone number.',
        'Clear working hours and list of core services you actually fulfill.',
        '5 to 10 genuine photos of your space, signboard, team, or product samples.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499.',
        'Google Business Profile: Rs 2,999.',
        'Google Business Profile & SEO / GEO / AEO: Rs 3,999 | Google Visibility Audit: Rs 2,499.',
      ],
      faqs: [
        {
          q: 'Why did Google ask for live video verification for my business profile?',
          a: 'Google increasingly verifies real physical premises via continuous smartphone video showing street signage, workspace interior, and proof of management.',
        },
        {
          q: 'Can SAGEDO guarantee instant top Map Pack placement across all neighborhoods?',
          a: 'No honest provider controls Google distance algorithms or competitor density, but clean categories, matching schema, real photos, and active review workflows build durable local authority.',
        },
        {
          q: 'Is Google Business Profile worth optimizing if I also serve pan-India clients remotely?',
          a: 'Yes. Your real Mohali or home city base still needs verified authority alongside your website.',
        },
      ],
      ctaLabel: 'Order Google Business Profile Setup (Rs 2,999) at /orders',
      ctaHref: '/orders',
    }),
  },

  '/blog/best-app-development-company-india-2026': {
    title: 'How to Pick an Affordable App Development Team in India | SAGEDO',
    description:
      'Checklist for Indian founders hiring a mobile or web app developer in 2026: scope ownership, stack selection, red flags, and SAGEDO Rs 75,000 app pricing.',
    content: buildStructuredGuide({
      h1: 'How to Choose an App Development Partner in India Without Burning Cash',
      intro:
        'Indian founders planning a customer app, booking tool, or operations portal face two extremes: mega-agencies quoting Rs 8,00,000+ for basic CRUD apps, and unvetted freelancers disappearing halfway through authentication bugs. Before signing any app contract in 2026, evaluate teams using four plain technical checks, and verify whether a fast Progressive Web App (PWA) saves you months before native app store deployment.',
      howItWorks: [
        '<strong>Check 1 - Inspect real live apps rather than Figma slides:</strong> Open working production apps built by the team on a budget 4G smartphone and test button latency and error states.',
        '<strong>Check 2 - Decide web app vs full Play Store / App Store build honestly:</strong> Many Indian service businesses perform better with a mobile-first web app (Rs 15,000 to Rs 35,000) before investing Rs 75,000+ in native distribution.',
        '<strong>Check 3 - Insist on source-code repo ownership and clear pricing:</strong> Avoid open-ended hourly billing without sprint milestones.',
        '<strong>Check 4 - Verify backend security and payment readiness:</strong> Check server-side validation, database security rules, and Razorpay or notification pipelines.',
      ],
      timeline:
        'Web Apps (LaunchPad Growth, Rs 35,000) ship in 14 working days. Full Mobile App Development (Rs 75,000) ships across a 21 to 45 day build-and-store review schedule depending on Play Store and Apple checks.',
      whatWeNeed: [
        'Core user flow written in 1 page (who logs in, what actions they perform, what gets saved).',
        'Whether Android Play Store, iOS App Store, or browser-installable mobile web access is needed first.',
        'Payment, messaging, or internal ERP integrations required at v1.',
      ],
      pricing: [
        'LaunchPad Starter (mobile-first responsive MVP site & capture flow): Rs 15,000.',
        'LaunchPad Growth (expanded web application with workflows and dashboards): Rs 35,000.',
        'LaunchPad Scale: Rs 50,000 | Full Mobile App Development (Android/iOS): Rs 75,000.',
      ],
      faqs: [
        {
          q: 'Do I get full Git repository access after SAGEDO builds my app?',
          a: 'Yes. Clients own their codebase, database accounts, and store accounts cleanly.',
        },
        {
          q: 'Can SAGEDO review an existing broken React or Node app before rebuilding?',
          a: 'Yes. Start with a Technical Audit or AI & Web Growth Audit (Rs 1,999) so we only rebuild what is actually broken.',
        },
        {
          q: 'Why keep v1 focused on core features instead of building 20 screens at once?',
          a: 'Shipping core login, booking, and payments fast puts real users on your app months earlier and avoids paying to build features nobody uses.',
        },
      ],
      ctaLabel: 'Book an app architecture scope call at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/blog/why-indian-startup-websites-get-zero-google-traffic': {
    title: 'Why Indian Startup Websites Get Zero Google Traffic | SAGEDO',
    description:
      'Diagnose client-side React blank-page crawls, slow 4G mobile loads, missing schema, and vague headlines costing Indian startups Google traffic.',
    content: buildStructuredGuide({
      h1: 'Why Most Indian Startup Websites Get Zero Google Search Traffic (And How to Fix It)',
      intro:
        'Hundreds of startups spend Rs 50,000 on flashy animated homepages, launch on LinkedIn, and wonder six months later why almost nobody finds them on Google Search. The cause is rarely bad luck. Across technical audits from our Mohali studio, four concrete engineering mistakes silence early-stage Indian sites.',
      howItWorks: [
        '<strong>1. Empty JavaScript shells for crawlers:</strong> Pure client-side React SPAs without HTML pre-rendering serve near-blank pages until heavy JS downloads, leaving Google and AI crawlers guessing.',
        '<strong>2. Vague slogans instead of clear query answers:</strong> Headlines saying "Reinventing tomorrow" match zero buyer searches like "custom CRM developer India" or "website cost in Mohali".',
        '<strong>3. Heavy unoptimized hero assets choking 4G mobile phones:</strong> Slow LCP (Largest Contentful Paint) drives mobile bounce before visitors ever scroll.',
        '<strong>4. Thin sub-300-word pages and orphan links:</strong> Without clean internal linking, sitemap hygiene, and factual FAQs, Google leaves pages marked Discovered or Crawled - currently not indexed.',
      ],
      timeline:
        'Technical fixes start right away: SEO Fix (Rs 499) delivers within 48 hours, and Full Visibility Fix covering SEO, AEO (Answer Engine Optimization), and GEO (Generative Engine Optimization) (Rs 1,500) completes in 72 hours.',
      whatWeNeed: [
        'Your live website URL and Google Search Console inspection screen (if already verified).',
        'Top 5 real search queries your actual paying customers type before calling you.',
        'Permission to update titles, structured JSON-LD, sitemap, and HTML pre-rendering.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499 | Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'SEO / GEO / AEO Blog Engine: Rs 1,499 | Google Visibility Audit: Rs 2,499.',
        'SEO / GEO / AEO Maintenance: Rs 2,999/month.',
      ],
      faqs: [
        {
          q: 'Do I have to throw away my React website to rank on Google?',
          a: 'No. Proper build-time pre-rendering of static route HTML, clean canonical tags, and useful page text lets React apps index cleanly while staying fast.',
        },
        {
          q: 'How long after technical fixes does Google Search Console update?',
          a: 'Google re-crawls sitemaps and inspected URLs over several days to weeks depending on crawl frequency, while Search Console URL Inspection shows instant live-test readiness.',
        },
        {
          q: 'Does GEO also help tools like ChatGPT recommend my business accurately?',
          a: 'Yes. Clear entity identity, consistent address/contact facts, and factual Q&A markup help AI answer engines read and cite your pages cleanly.',
        },
      ],
      ctaLabel: 'Fix crawl and visibility bottlenecks with Rs 499 SEO Fix at /orders',
      ctaHref: '/orders',
    }),
  },

  '/blog/how-i-fixed-sagedo-visibility-google-chatgpt': {
    title: 'How SAGEDO Fixed Its Own Visibility on Google & AI Search | SAGEDO',
    description:
      'Transparent breakdown of technical SEO, Organization JSON-LD, AEO, and GEO updates used on sagedo.in to help Google and AI search read entity facts.',
    content: buildStructuredGuide({
      h1: 'How We Fixed SAGEDO Entity Visibility Across Google and AI Assistants',
      intro:
        'When we launched the earliest build of SAGEDO, searching our own brand or "SAGEDO Mohali" returned fragmented results, and AI tools like ChatGPT confused "Sage Do" with unrelated global software names. Instead of complaining about algorithms, we documented and fixed every technical gap openly on our own site, giving Indian businesses a real blueprint they can inspect directly.',
      extraHtml: `<h2>Aligning Search Consoles, Schemas, and Plain-English Content</h2>
<p>Search visibility improves when your HTML pages, XML sitemap, structured schema entities, and real user queries all point cleanly in one direction. Publishing focused industry pages and eliminating broken duplicate URLs ensures Googlebot and Bingbot spend crawl budget on real revenue pages.</p>`,
      howItWorks: [
        '<strong>1. Unified Organization JSON-LD identity site-wide:</strong> Explicitly declared name SAGEDO, alternateName variants ("SAGE DO", "Sage Do", "SageDo"), Mohali address, and official social handles across every route.',
        '<strong>2. Build-time HTML pre-rendering across all public URLs:</strong> Ensured crawlers receive full page titles, meta descriptions, canonical links, FAQs, and visible content immediately without executing heavy client bundles.',
        '<strong>3. Eliminated thin pages and duplicate redirects:</strong> Consolidated redundant stub URLs via clean 301 redirects, added `noindex` to utility dashboards, and expanded service guides cleanly.',
        '<strong>4. Connected real Search Console & Bing Webmaster sitemaps:</strong> Tracked actual impressions and rebuilt titles strictly around phrases real people search.',
      ],
      timeline:
        'The same technical SEO + AEO + GEO audit-and-fix checklist is packaged into our Rs 1,500 Full Visibility Fix completed in 72 hours for client domains.',
      whatWeNeed: [
        'Your canonical domain, exact legal/brand name variations, and official social profile URLs.',
        'Real city headquarters address (SCO or office location) and verified service scope.',
        'Access to publish updated HTML meta, schema JSON-LD, and XML sitemap.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499.',
        'Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'SEO / GEO / AEO Maintenance: Rs 2,999/month.',
      ],
      faqs: [
        {
          q: 'Why does having both "SAGEDO" and alternate names in schema matter?',
          a: 'Users search spacing variations like "Sage Do" or "SageDo". Structured `alternateName` fields tell Google and AI crawlers these refer to one single company.',
        },
        {
          q: 'Does IndexNow actually help Bing and AI search engines pick up updates?',
          a: 'Yes. Pinging IndexNow whenever pages are updated or added alerts participating search crawlers right away.',
        },
        {
          q: 'Do you fabricate fake press logos to build authority?',
          a: 'Never. Clean technical schemas, consistent entity facts, honest pricing, and real directory listings build lasting credibility safely.',
        },
      ],
      ctaLabel: 'Apply the same Full Visibility Fix (Rs 1,500) to your domain at /orders',
      ctaHref: '/orders',
    }),
  },

  '/blog/fixed-1000-user-app-crash-2-hours': {
    title: 'How AI + Human Debugging Resolves Production Web Crashes Fast | SAGEDO',
    description:
      'Practical breakdown of diagnosing cache-mismatch JS bundle crashes, API timeouts, and broken mobile checkouts rapidly using clean logs and AI.',
    content: buildStructuredGuide({
      h1: 'Diagnosing Production Web & App Crashes Fast: Layer-by-Layer Method',
      intro:
        'When a live customer-facing app throws blank screens or 500 payment errors after a deployment, random trial-and-error edits make downtime worse. Combining AI log parsing with disciplined full-stack debugging solves issues like hashed chunk 404 mismatches, broken CORS/CSP rules, or database pool timeouts in hours instead of days.',
      howItWorks: [
        '<strong>1. Reproduce with real network headers and console errors first:</strong> Never guess inside UI components before checking HTTP status codes, failing asset hashes, CSP violation logs, and API responses.',
        '<strong>2. Separate cache-layer problems from backend failures:</strong> Stale service workers or missing HTML cache control headers frequently send returning mobile visitors to old hashed JS chunks that were deleted in a new deploy.',
        '<strong>3. Verify checkout, webhooks, and database transactions under staging load:</strong> Test signature checks, row locks, and error fallbacks before pushing to production.',
        '<strong>4. Put automated smoke gates in front of every deploy:</strong> Verify health endpoints, route 200 checks, and key forms automatically so broken bundles never stay live.',
      ],
      timeline:
        'Emergency debugging and AI & Web Growth / Architecture Reviews start within 24 hours; dedicated Website Maintenance (Rs 1,499) and Full Stack Maintenance Plans (Rs 7,999) protect deployments continuously.',
      extraHtml: `<h2>Preventing Repeat Downtime Through Automated Verification</h2>
<p>Fixing a bug once is only half the job. Adding pre-merge TypeScript checks, production route smoke probes, and automated rollback checks keeps new releases from breaking customer signups or checkout modals silently.</p>`,
      whatWeNeed: [
        'Failing URL, exact steps to reproduce, or error screenshot from browser DevTools / server logs.',
        'Read access to hosting deployment logs (such as Vercel, Node server, or PostgreSQL logs).',
        'Staging environment credentials so live user sessions stay unaffected during diagnosis.',
      ],
      pricing: [
        'SEO Fix / Speed Quick Fix: Rs 499.',
        'Website Maintenance: Rs 1,499 | AI Workflow Consulting & Audit: Rs 14,999.',
        'Full Stack Plan: Rs 7,999 | Managed AI Cybersecurity & Risk: Rs 29,999.',
      ],
      faqs: [
        {
          q: 'Why do blank white screens happen right after deploying a Vite or React app?',
          a: 'Often a browser cached the old HTML entrypoint, which tries to fetch lazy-loaded JS filenames that no longer exist on the CDN after the new deploy.',
        },
        {
          q: 'Can third-party scripts or payment checkouts trigger CSP errors silently?',
          a: 'Yes. Missing script-src, frame-src, or connect-src directives in vercel.json block Razorpay modals or analytics until explicitly audited.',
        },
        {
          q: 'Does SAGEDO review third-party codebases built by earlier freelancers?',
          a: 'Yes. We frequently audit, stabilize, and document inherited React/Node codebases cleanly.',
        },
      ],
      ctaLabel: 'Book an urgent technical review or maintenance check at /book-call',
      ctaHref: '/book-call',
    }),
  },

  '/blog/indian-startups-need-ai-human-execution': {
    title: 'Why Indian Businesses Need AI + Human Hybrid Execution | SAGEDO',
    description:
      'Compare slow agencies, disappearing freelancers, pure DIY AI prompts, and SAGEDO AI + human execution built in Mohali for India.',
    content: buildStructuredGuide({
      h1: 'Why Indian Businesses Need AI Speed Paired With Human Precision',
      intro:
        'Indian founders trying to ship digital systems usually hit three frustrating paths: traditional agencies charging large overhead retainers with multi-month delays, cheap freelancers going silent mid-project, or DIY AI tools generating raw code and text that break when connected to real payments, domains, and SEO rules. SAGEDO combines AI execution speed with human quality accountability.',
      howItWorks: [
        '<strong>Where AI works best:</strong> Rapidly drafting page structures, researching structured schemas, summarizing workflows, and formatting multi-route starter code.',
        '<strong>Where human engineers and editors step in:</strong> Checking every fact against honesty rules, testing Razorpay checkout and mobile tap targets at 390px, configuring DNS cleanly, and ensuring plain English reads naturally.',
        '<strong>Fixed rupee packages with transparent timelines:</strong> Instead of unpredictable hourly retainers, startups buy exact deliverables starting at Rs 499.',
      ],
      timeline:
        'Micro technical fixes ship in 48 to 72 hours; custom websites ship in 7 to 10 days; LaunchPad systems ship in 7 to 21 days.',
      extraHtml: `<h2>Why Clear Scope and Fixed Rupee Pricing Beat Retainer Uncertainty</h2>
<p>Small Indian businesses need predictable outcomes rather than open-ended agency hours. Combining AI speed with accountable engineers in Mohali bridges the execution gap cleanly: fast turnaround without sacrificing security, SEO accuracy, or human responsiveness.</p>`,
      whatWeNeed: [
        'Your core goal: get found on Google, capture WhatsApp leads fast, or build a custom internal workflow.',
        'Direct, honest scope without chasing 15 unrelated features on day one.',
        'One decision-maker for fast review sign-offs.',
      ],
      pricing: [
        'Micro entry fixes: Rs 499 (SEO Fix) | Rs 999 (WhatsApp Auto-Reply) | Rs 1,500 (Full Visibility Fix).',
        'Website Design & Development: Rs 10,000 | LaunchPad Starter: Rs 15,000.',
        'LaunchPad Growth: Rs 35,000 | Sovereign Revenue Engine: Rs 1,50,000.',
      ],
      faqs: [
        {
          q: 'Is SAGEDO purely automated software with zero human support?',
          a: 'No. Every order is reviewed, deployed, and verified by our human team based in Aerocity, Mohali, Punjab, with direct WhatsApp and email support.',
        },
        {
          q: 'How is this different from generating code myself in ChatGPT?',
          a: 'ChatGPT stops at raw snippets in a chat window. SAGEDO handles architecture, real database wiring, CSP security, mobile speed audits, SEO pre-rendering, and verified production deployment.',
        },
        {
          q: 'Can I start with one Rs 499 or Rs 1,500 fix before trusting a larger project?',
          a: 'Yes. That is specifically why we built low-friction micro fixes with 48 to 72 hour delivery.',
        },
      ],
      ctaLabel: 'See all transparent AI + Human packages at /services',
      ctaHref: '/services',
    }),
  },

  '/blog/5-signs-business-needs-sagedo': {
    title: '5 Signs Your Business Needs a Dedicated Execution Partner | SAGEDO',
    description:
      'Clear checklist showing when scattered freelancers, missed WhatsApp calls, invisible Google listings, and spreadsheet chaos cost more than fixing them.',
    content: buildStructuredGuide({
      h1: '5 Clear Signs Your Business Needs an Execution Partner Now',
      intro:
        'Most business owners wait until leads dry up before fixing their website, search presence, and follow-up flow. Looking closely at daily operations reveals five warning signals that cost real revenue every week while remaining simple to fix.',
      howItWorks: [
        '<strong>Sign 1 - Chasing multiple freelancers on WhatsApp:</strong> Coordinating separate logo, website, and SEO contacts steals founder hours while nobody owns end-to-end results.',
        '<strong>Sign 2 - Customers ask for your site link and find an outdated placeholder:</strong> Slow pages or broken links quietly turn warm referrals toward competitors.',
        '<strong>Sign 3 - Evening or Sunday WhatsApp inquiries sit unanswered until Monday:</strong> Buyers move to the next vendor within minutes without a clean auto-reply greeting.',
        '<strong>Sign 4 - Staff track active orders inside scattered chat threads and Excel sheets:</strong> Leads drop silently without owner assignment or timestamped history.',
        '<strong>Sign 5 - Searching your category + city on Google or AI shows competitors first:</strong> Missing Google Business Profile categorization and missing AEO/GEO schemas hand free organic demand away.',
      ],
      timeline:
        'You can solve Signal 5 in 48 to 72 hours (Rs 499 to Rs 1,500), Signal 3 right after Meta WhatsApp verification (Rs 999), and Signals 1, 2, and 4 within 7 to 21 days.',
      whatWeNeed: [
        'Honest shortlist of which of these 5 bottlenecks hurts most today.',
        'Your current site link, WhatsApp number, and target customer group.',
        '20 minutes to align on a clean starting sprint.',
      ],
      pricing: [
        'SEO Fix (audit + fix): Rs 499 | WhatsApp Auto-Reply Setup: Rs 999 | Full Visibility Fix (SEO + AEO + GEO): Rs 1,500.',
        'Website Design & Development: Rs 10,000 | Sales Automation: Rs 14,999.',
        'Lead Generation & Custom CRM: Rs 30,000 | Complete Business Launchpad Combo: Rs 19,999.',
      ],
      faqs: [
        {
          q: 'Do we have to fix all 5 areas simultaneously in one big invoice?',
          a: 'No. Fix the single highest-leak area first, such as Rs 499 SEO Fix or Rs 999 WhatsApp Auto-Reply, see real execution quality, and expand step by step.',
        },
        {
          q: 'How does SAGEDO keep founder time minimal during builds?',
          a: 'We ask concise structured questions upfront, build a testable preview, and deliver email and dashboard status updates clearly.',
        },
        {
          q: 'What if I want a free look at how my new homepage could read first?',
          a: 'Open /build-my-site or request a free 24-hour preview at /free-demo with zero commitment.',
        },
      ],
      ctaLabel: 'Fix your #1 bottleneck today with a free preview at /free-demo',
      ctaHref: '/free-demo',
    }),
  },
};

export function buildVerticalPrerenderRoutes() {
  const verticalsPath = path.join(ROOT_DIR, 'shared', 'verticals.json');
  const verticals = JSON.parse(fs.readFileSync(verticalsPath, 'utf-8'));

  return verticals.map((v) => {
    const pricingLines = (v.packageIds || []).map((id) => {
      const m = VERTICAL_PACKAGE_META[id];
      return m ? `${m.name}: ${m.price}` : id;
    });

    const html = buildStructuredGuide({
      h1: v.heroHeading,
      intro: `${v.heroSubline} Who this fits best: ${v.whoItIsFor}`,
      howItWorksTitle: 'What SAGEDO Sets Up & How It Works',
      howItWorks: [
        ...(v.whatSagedoSetsUp || []).map((item) => esc(item)),
        ...(v.processSteps || []).map(
          (step) => `<strong>${esc(step.title)}:</strong> ${esc(step.detail)}`
        ),
      ],
      timelineTitle: 'Timeline',
      timeline: esc(v.timeline),
      whatWeNeedTitle: 'What We Need From Your Team',
      whatWeNeed: [
        `Your ${esc(v.name.toLowerCase())} name, real city location or pan-India coverage, and primary WhatsApp/phone contact.`,
        'Core services, packages, timings, and top 5 customer questions your desk answers daily.',
        'Existing website or Google Business Profile link (if available; otherwise we build clean from scratch).',
      ],
      pricingTitle: 'Honest Published Pricing',
      pricing: pricingLines,
      faqs: (v.faqs || []).map((f) => ({ q: f.question, a: f.answer })),
      ctaLabel: v.ctaLabel || 'Explore services or request a free preview',
      ctaHref: v.ctaHref || '/free-demo',
    });

    const faqJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: (v.faqs || []).map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    };
    const breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://sagedo.in/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: 'https://sagedo.in/services' },
        { '@type': 'ListItem', position: 3, name: v.name, item: `https://sagedo.in${v.path}` },
      ],
    };

    return {
      path: v.path,
      title: v.title,
      description: v.description,
      jsonLd: [faqJsonLd, breadcrumbJsonLd]
        .map((schema) => `<script type="application/ld+json">${JSON.stringify(schema)}</script>`)
        .join('\n  '),
      content: html,
    };
  });
}

export function validateExpandedContent() {
  const issues = [];
  for (const [routePath, spec] of Object.entries(EXPANDED_CONTENT_BY_PATH)) {
    if (String(spec.content).includes('\u2014') || String(spec.title).includes('\u2014') || String(spec.description).includes('\u2014')) {
      issues.push(`Em dash found in expanded content for ${routePath}`);
    }
    const words = String(spec.content).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    if (words < 400) {
      issues.push(`Under 400 words (${words}) for ${routePath}`);
    }
  }
  const verticalRoutes = buildVerticalPrerenderRoutes();
  for (const vr of verticalRoutes) {
    const words = String(vr.content).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    if (vr.content.includes('\u2014') || words < 400) {
      issues.push(`Vertical route issue for ${vr.path} (words=${words})`);
    }
  }
  if (issues.length > 0) {
    throw new Error(`Expanded content validation failed:\n${issues.join('\n')}`);
  }
  return { expandedCount: Object.keys(EXPANDED_CONTENT_BY_PATH).length, verticalCount: verticalRoutes.length };
}
