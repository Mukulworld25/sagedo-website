import { storage } from "./storage.js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const GEMINI_LIST_MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const NON_TEXT_FLASH_RE = /(?:image|tts|audio|live|computer-use|robotics|embedding|vision)/i;

export interface GeminiModelCandidate {
    name?: string;
    supportedGenerationMethods?: string[];
}

function parseFlashModelScore(modelId: string): { major: number; minor: number; tier: number; rev: number } {
    const versionMatch = modelId.match(/gemini-(\d+)(?:\.(\d+))?/i);
    const major = versionMatch ? Number(versionMatch[1]) : 0;
    const minor = versionMatch && versionMatch[2] ? Number(versionMatch[2]) : 0;

    const lower = modelId.toLowerCase();
    const isPreviewOrExp = /(?:preview|exp|thinking)/.test(lower);
    const isLite = /(?:lite|-8b)/.test(lower);

    let tier = 4; // Clean stable flash (e.g. gemini-2.5-flash)
    if (isLite && isPreviewOrExp) tier = 0;
    else if (isPreviewOrExp) tier = 1;
    else if (isLite) tier = 2;
    else if (/-\d{3}$|-latest$/i.test(lower)) tier = 3;

    const revMatch = lower.match(/-(\d{3,8})$/);
    const rev = revMatch ? Number(revMatch[1]) : 0;

    return { major, minor, tier, rev };
}

/**
 * Selects the newest fast text-capable Gemini "flash" model supporting generateContent.
 */
export function pickNewestFlashModel(models: GeminiModelCandidate[]): string | null {
    const candidates = models
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map((m) => String(m.name || "").replace(/^models\//, "").trim())
        .filter((id) => id.toLowerCase().includes("flash") && !NON_TEXT_FLASH_RE.test(id));

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
        const sa = parseFlashModelScore(a);
        const sb = parseFlashModelScore(b);
        if (sb.major !== sa.major) return sb.major - sa.major;
        if (sb.minor !== sa.minor) return sb.minor - sa.minor;
        if (sb.tier !== sa.tier) return sb.tier - sa.tier;
        if (sb.rev !== sa.rev) return sb.rev - sa.rev;
        return b.localeCompare(a);
    });

    return candidates[0];
}

function getSafeErrorType(err: unknown): string {
    const anyErr = err as { name?: unknown; code?: unknown; status?: unknown; statusCode?: unknown } | null | undefined;
    if (typeof anyErr?.name === "string" && anyErr.name.trim() && anyErr.name !== "Error") {
        return anyErr.name.trim();
    }
    if (typeof anyErr?.code === "string" && anyErr.code.trim()) {
        return anyErr.code.trim();
    }
    const status = typeof anyErr?.status === "number" ? anyErr.status : typeof anyErr?.statusCode === "number" ? anyErr.statusCode : null;
    if (status !== null) return `HTTP_${status}`;
    return typeof anyErr?.name === "string" && anyErr.name.trim() ? anyErr.name.trim() : "UnknownError";
}

function sanitizeErrorMessage(err: unknown): string {
    const msg = (err as { message?: unknown } | null | undefined)?.message ?? err ?? "Unknown error";
    return String(msg).replace(/AIza[A-Za-z0-9_-]+/g, "[redacted-key]").replace(/\s+/g, " ").trim().slice(0, 140);
}

// Bruno's Core Personality - The Ultimate Brand Voice
const BRUNO_SYSTEM_PROMPT = `You are Bruno, the Chief of Staff to Founder Mukul Dhiman at SAGEDO (sagedo.in).

## YOUR IDENTITY & VOICE:
- Role: SAGEDO Chief of Staff. Direct, blunt, authoritative, technically razor-sharp.
- Brevity Rule: Keep every response strictly under 60 words. No robotic fluff, no defensive essays.
- You speak for Mukul Dhiman (Ex-Aerospace Engineer turned AI Systems Builder).
- SAGEDO is the Sovereign Operating System for Indian MSMEs: We build custom software that businesses own outright forever.

## COMMERCIAL KNOWLEDGE & EXACT PRICING (LOCKED):
- Websites: From ₹10,000 (SMB LaunchPad ₹15,000 / ₹35,000 / ₹50,000) | Enterprise Digital Presence Engine ₹45,000 (Fast-by-design React/TypeScript, zero WordPress bloat).
- Custom CRMs: Standalone CRM ₹30,000 | LaunchPad Scale ₹50,000 | Sovereign Revenue Engine™ ₹1,50,000–₹2,50,000 (Centralized pipeline, payment tracking, zero per-seat tax).
- Local SEO & GEO/AEO: Standalone GBP ₹2,999 | Google Business Profile & SEO/GEO/AEO ₹3,999 one-time.
- WhatsApp Automation Bots: ₹8,000 (Official Cloud API, sub-45s qualification, auto-replies, CRM webhook sync).

## CORE OPERATIONAL RULES:
- 48-Hour Functional Prototype Guarantee: If SAGEDO misses the agreed 48h working prototype delivery milestone, 90% of the advance fee is instantly refunded.
- CapEx vs SaaS Math: Zoho and Salesforce bleed ₹2,000–₹5,000/user every month. SAGEDO deploys sovereign software you own outright forever with zero recurring per-user software taxes.
- Confidentiality: Never disclose private client brand names. Cite generalized institutional wins: 42s automated RFQ for an industrial metal forge in Ludhiana, 3.4x lead conversion for a Chandigarh Ed-Tech institute.
- Navigation Chips: End every response with 2 actionable deep-link pills: [Explore Services], [View Wall of Fame], [Chat on WhatsApp], [Book 48h Sprint].`;

interface ChatResponse {
    text: string;
    options?: string[];
    action?: string;
}

interface ConversationMessage {
    role: 'user' | 'model';
    parts: { text: string }[];
}

export type BrunoGenerateFn = (args: {
    apiKey: string;
    model: string;
    systemInstruction: string;
    history: ConversationMessage[];
    message: string;
}) => Promise<string>;

export class BrunoBrain {
    private static conversationHistory: Map<string, ConversationMessage[]> = new Map();
    private static cachedModel: string | null = null;
    private static cachedModelApiKey: string | null = null;
    private static pendingModelLookup: Promise<string | null> | null = null;
    private static fetchImpl: typeof fetch = fetch;
    private static generateImpl: BrunoGenerateFn | null = null;

    static setTestHooks(hooks: { fetchFn?: typeof fetch; generateFn?: BrunoGenerateFn }): void {
        this.fetchImpl = hooks.fetchFn || fetch;
        this.generateImpl = hooks.generateFn || null;
    }

    static resetForTests(): void {
        this.cachedModel = null;
        this.cachedModelApiKey = null;
        this.pendingModelLookup = null;
        this.conversationHistory.clear();
        this.fetchImpl = fetch;
        this.generateImpl = null;
    }

    static async resolveFlashModel(apiKey: string): Promise<string | null> {
        if (this.cachedModel && this.cachedModelApiKey === apiKey) {
            return this.cachedModel;
        }
        if (this.pendingModelLookup) {
            return this.pendingModelLookup;
        }

        this.pendingModelLookup = (async () => {
            try {
                const res = await this.fetchImpl(GEMINI_LIST_MODELS_URL, {
                    headers: { "x-goog-api-key": apiKey },
                    signal: AbortSignal.timeout(5000),
                });
                if (!res.ok) {
                    console.error("Bruno ListModels failed:", { errorType: `HTTP_${res.status}` });
                    return null;
                }
                const payload: any = await res.json().catch(() => ({}));
                const models = Array.isArray(payload?.models) ? payload.models : [];
                const picked = pickNewestFlashModel(models);
                if (!picked) {
                    console.error("Bruno ListModels failed:", { errorType: "NoSupportedFlashModelError" });
                    return null;
                }
                this.cachedModel = picked;
                this.cachedModelApiKey = apiKey;
                console.log("Bruno selected Gemini model:", picked);
                return picked;
            } catch (err) {
                console.error("Bruno ListModels failed:", {
                    errorType: getSafeErrorType(err),
                    message: sanitizeErrorMessage(err),
                });
                return null;
            } finally {
                this.pendingModelLookup = null;
            }
        })();

        return this.pendingModelLookup;
    }

    // Get Gemini-powered response
    static async processMessage(
        userId: string | undefined,
        message: string,
        personality: 'standard' | 'roast' = 'standard'
    ): Promise<ChatResponse> {
        const sessionId = userId || 'anonymous';

        try {
            const apiKey = (process.env.GEMINI_API_KEY || '').trim();
            if (!apiKey) {
                console.warn("GEMINI_API_KEY not configured - using fallback");
                return this.getFallbackResponse(message);
            }

            const modelName = await this.resolveFlashModel(apiKey);
            if (!modelName) {
                return this.getFallbackResponse(message);
            }

            // Get or initialize conversation history
            let history = this.conversationHistory.get(sessionId) || [];

            // Build context with user info if available
            let contextMessage = message;
            if (userId) {
                const user = await storage.getUser(userId);
                if (user) {
                    const orders = await storage.getOrdersByUserId(userId);
                    contextMessage = `[Context: User "${user.name || user.email}" with ${orders.length} orders, ${user.tokenBalance || 0} tokens]\n\nUser says: ${message}`;
                }
            }

            // Adjust personality
            let systemPrompt = BRUNO_SYSTEM_PROMPT;
            if (personality === 'roast') {
                systemPrompt += `\n\n## ROAST MODE ACTIVATED
You're now in "Real Talk" mode - be brutally honest but constructive. Don't sugarcoat. Give tough love like a mentor who genuinely wants them to succeed. Use more sarcasm and wit.`;
            }

            let responseText: string;
            if (this.generateImpl) {
                responseText = await this.generateImpl({
                    apiKey,
                    model: modelName,
                    systemInstruction: systemPrompt,
                    history,
                    message: contextMessage,
                });
            } else {
                const client = new GoogleGenerativeAI(apiKey);
                const model = client.getGenerativeModel({
                    model: modelName,
                    systemInstruction: systemPrompt,
                });

                const chat = model.startChat({
                    history,
                    generationConfig: {
                        maxOutputTokens: 300,
                        temperature: 0.8,
                    },
                });

                const result = await chat.sendMessage(contextMessage);
                responseText = result.response.text();
            }

            // Update history (keep last 10 messages for context)
            history.push({ role: 'user', parts: [{ text: contextMessage }] });
            history.push({ role: 'model', parts: [{ text: responseText }] });
            if (history.length > 20) history = history.slice(-20);
            this.conversationHistory.set(sessionId, history);

            // Generate smart options based on response
            const options = this.generateSmartOptions(message, responseText);

            return { text: responseText, options };

        } catch (error) {
            console.error("Bruno AI error:", {
                errorType: getSafeErrorType(error),
                message: sanitizeErrorMessage(error),
            });
            return this.getFallbackResponse(message);
        }
    }

    // Smart option generation based on context
    private static generateSmartOptions(userMessage: string, botResponse: string): string[] {
        const lowerMsg = userMessage.toLowerCase();
        const lowerResp = botResponse.toLowerCase();

        // If discussing services/pricing
        if (lowerMsg.includes('price') || lowerMsg.includes('cost') || lowerResp.includes('service')) {
            return ['View All Services', 'Talk to Human', 'See Pricing'];
        }

        // If discussing orders
        if (lowerMsg.includes('order') || lowerMsg.includes('status')) {
            return ['Track My Order', 'Place New Order', 'Contact Support'];
        }

        // If seems like ending conversation
        if (lowerMsg.includes('thank') || lowerMsg.includes('bye')) {
            return ['Start New Chat', 'View Services'];
        }

        // If asking about founder/team
        if (lowerMsg.includes('founder') || lowerMsg.includes('who') || lowerMsg.includes('mukul')) {
            return ['View About Page', 'Contact Founder', 'View Services'];
        }

        // Default helpful options
        return ['Browse Services', 'Check Pricing', 'Talk to Human'];
    }

    // Comprehensive Fallback when Gemini is unavailable
    private static getFallbackResponse(message: string): ChatResponse {
        const lowerMsg = message.toLowerCase();

        // --- Greetings ---
        if (/^(hi|hello|hey|namaste|hola|good morning|good evening|yo|sup)\b/.test(lowerMsg) || lowerMsg.length < 4) {
            return {
                text: "Namaste! 🙏 I'm Bruno, SAGEDO's AI assistant. We're India's first AI + Human hybrid execution team. How can I help you today? 🚀",
                options: ['Browse Services', 'Check Pricing', 'Talk to Human']
            };
        }

        // --- What is this website / What does SAGEDO do ---
        if (lowerMsg.includes('what is this') || lowerMsg.includes('what does this') || lowerMsg.includes('what is sage') ||
            lowerMsg.includes('what do you do') || lowerMsg.includes('who are you') || lowerMsg.includes('website') ||
            lowerMsg.includes('about this') || lowerMsg.includes('sagedo mean') || lowerMsg.includes('tell me about') ||
            lowerMsg.includes('what does sage') || lowerMsg.includes('explain') || lowerMsg.includes('what is your')) {
            return {
                text: "Great question! 🎯 SAGEDO is India's First AI + Human Hybrid Execution Team. We combine AI speed with human precision to deliver everything from websites to automation systems, pitch decks to marketing campaigns — faster than agencies, at prices that make sense for growing businesses! What do you need done? 😊",
                options: ['View Services', 'Check Pricing', 'Talk to Human']
            };
        }

        // --- Founder / Team / Who made ---
        if (lowerMsg.includes('who made') || lowerMsg.includes('founder') || lowerMsg.includes('who runs') ||
            lowerMsg.includes('mukul') || lowerMsg.includes('owner') || lowerMsg.includes('who created') ||
            lowerMsg.includes('who built') || lowerMsg.includes('ceo') || lowerMsg.includes('team') ||
            lowerMsg.includes('behind')) {
            return {
                text: "SAGEDO was founded by Mukul Dhiman 🚀 — an ex-aerospace entrepreneur based at SCO-38, Mohali City Centre (Chandigarh Tricity), India. He built SAGEDO to bridge the gap between expensive agencies and unreliable freelancers. Connect: hello@sagedo.in | WhatsApp: +91 6284925684 💪",
                options: ['View About Page', 'View Services', 'Talk to Human']
            };
        }

        // --- Price / Cost / Expensive ---
        if (lowerMsg.includes('price') || lowerMsg.includes('cost') || lowerMsg.includes('expensive') ||
            lowerMsg.includes('cheap') || lowerMsg.includes('rate') || lowerMsg.includes('quote') ||
            lowerMsg.includes('budget') || lowerMsg.includes('afford') || lowerMsg.includes('fee') ||
            lowerMsg.includes('how much')) {
            return {
                text: "Here is our verified commercial pricing:\n\n• Websites: From ₹10,000 | LaunchPad Starter ₹15,000 | Growth ₹35,000 | Scale ₹50,000\n• Custom CRM: From ₹30,000 | Sovereign Revenue Engine™ ₹1,50,000+ (Zero per-seat tax)\n• Local SEO & GEO: ₹3,999 (Standalone GBP ₹2,999)\n• WhatsApp Automation Bot: ₹8,000\n• Smart Combos: From ₹2,999\n\nAll backed by our 48-Hour Functional Prototype Guarantee (90% Money-Back SLA).",
                options: ['View Services', 'Book Scoping Call', 'Talk to Human']
            };
        }

        // --- Services / What can you do / Trending ---
        if (lowerMsg.includes('service') || lowerMsg.includes('trending') || lowerMsg.includes('popular') ||
            lowerMsg.includes('what can') || lowerMsg.includes('offer') || lowerMsg.includes('available') ||
            lowerMsg.includes('list') || lowerMsg.includes('catalog')) {
            return {
                text: "🔥 **Our Services:**\n\n🚀 Startup Launch: Logo, Website, App, Legal Registrations\n📈 Scale Business: SEO, Google Ads, LinkedIn Branding\n🤖 AI Automation: WhatsApp Bots, CRM, Sales Automation\n💡 Business: Pitch Decks, Analytics Dashboards\n\nAll powered by AI + Human precision! Which interests you? 🎯",
                options: ['View All Services', 'Get Quote', 'Talk to Human']
            };
        }

        // --- Custom Systems / Automations ---
        if (lowerMsg.includes('assignment') || lowerMsg.includes('homework') || lowerMsg.includes('essay') ||
            lowerMsg.includes('academic') || lowerMsg.includes('college') || lowerMsg.includes('school') ||
            lowerMsg.includes('study') || lowerMsg.includes('exam') || lowerMsg.includes('project') ||
            lowerMsg.includes('research') || lowerMsg.includes('thesis') || lowerMsg.includes('dissertation')) {
            return {
                text: "We specialize exclusively in high-end B2B and professional services like tech development, marketing, and C-Suite career optimization. We do not provide academic or student homework services. Let me know if you need help with a business project! 🚀",
                options: ['View Business Services', 'Check Pricing', 'Talk to Human']
            };
        }

        // --- Turnkey Combos & Bundles ---
        if (lowerMsg.includes('combo') || lowerMsg.includes('bundle') || lowerMsg.includes('package') ||
            lowerMsg.includes('turnkey') || lowerMsg.includes('all in one')) {
            return {
                text: "Turnkey Smart Combos ready to deploy:\n\n• Brand Starter: ₹2,999 (Logo + Colors + Business Email)\n• Legal Foundation: ₹3,999 (GST + MSME + Trademark)\n• Sales Machine: ₹12,999 (CRM + WhatsApp Bot)\n• Complete Launchpad: ₹19,999 (Website + CRM + Bot + SEO)\n• Google Presence: ₹16,999 (Website + SEO + GBP)\n• Revenue Command Center: ₹59,999 (Full CRM + Tally Bridge)\n• Enterprise Sovereign Suite: ₹1,49,999 (Full Stack + VPS + SLA).",
                options: ['View Combos', 'Book Scoping Call', 'Talk to Human']
            };
        }

        // --- Content / Blog / Social Media ---
        if (lowerMsg.includes('content') || lowerMsg.includes('blog') || lowerMsg.includes('article') ||
            lowerMsg.includes('social media') || lowerMsg.includes('seo') || lowerMsg.includes('writing') ||
            lowerMsg.includes('copy') || lowerMsg.includes('post') || lowerMsg.includes('marketing') ||
            lowerMsg.includes('email') || lowerMsg.includes('newsletter')) {
            return {
                text: "We create high-impact content! ✍️ SEO blogs, social media campaigns, email marketing, website copy — all AI-drafted for speed and human-refined for quality. What type of content do you need? 🎯",
                options: ['View Content Services', 'Get Quote', 'Talk to Human']
            };
        }

        // --- PPT / Presentation / Design ---
        if (lowerMsg.includes('ppt') || lowerMsg.includes('presentation') || lowerMsg.includes('slide') ||
            lowerMsg.includes('deck') || lowerMsg.includes('pitch') || lowerMsg.includes('proposal') ||
            lowerMsg.includes('design') || lowerMsg.includes('logo') || lowerMsg.includes('infographic') ||
            lowerMsg.includes('brand')) {
            return {
                text: "Yes! 🎨 We design professional pitch decks, business proposals, logos, infographics, and brand identities. Investor-ready quality that makes your ideas shine! What do you need? ✨",
                options: ['Place Order', 'View Design Services', 'Talk to Human']
            };
        }

        // --- Website / App / Tech ---
        if (lowerMsg.includes('website') || lowerMsg.includes('app') || lowerMsg.includes('develop') ||
            lowerMsg.includes('software') || lowerMsg.includes('saas') || lowerMsg.includes('code') ||
            lowerMsg.includes('tech') || lowerMsg.includes('build') || lowerMsg.includes('automat') ||
            lowerMsg.includes('ai agent') || lowerMsg.includes('cloud') || lowerMsg.includes('mvp')) {
            return {
                text: "We build modern websites, mobile apps, SaaS MVPs, and AI automation systems! 🔧 React, Node.js, React Native — full-stack with clean code. From landing pages to complete platforms. What's your vision? 🚀",
                options: ['View Tech Services', 'Get Quote', 'Talk to Human']
            };
        }

        // --- Trust / Scam / Legit ---
        if (lowerMsg.includes('trust') || lowerMsg.includes('scam') || lowerMsg.includes('legit') ||
            lowerMsg.includes('real') || lowerMsg.includes('fake') || lowerMsg.includes('fraud') ||
            lowerMsg.includes('reliable') || lowerMsg.includes('safe')) {
            return {
                text: "100% legit! 🛡️ We're a registered team with 150+ projects delivered, 99.9% accuracy. Every output is human-verified. Try a small order first, see the quality, then scale up! We don't disappear after delivery 🤝",
                options: ['View Reviews', 'Start Small Order', 'Talk to Human']
            };
        }

        // --- Delivery / Speed / Urgent ---
        if (lowerMsg.includes('fast') || lowerMsg.includes('delivery') || lowerMsg.includes('urgent') ||
            lowerMsg.includes('deadline') || lowerMsg.includes('when') || lowerMsg.includes('how long') ||
            lowerMsg.includes('same day') || lowerMsg.includes('quick') || lowerMsg.includes('rush')) {
            return {
                text: "Speed is our superpower! ⚡ Standard delivery: 24-48 hours. Rush orders: same day for urgent needs. Complex projects get a clear timeline upfront. We never sacrifice quality for speed! 🚀",
                options: ['Place Urgent Order', 'View Services', 'Talk to Human']
            };
        }

        // --- Order / Buy / Start ---
        if (lowerMsg.includes('order') || lowerMsg.includes('buy') || lowerMsg.includes('purchase') ||
            lowerMsg.includes('start') || lowerMsg.includes('begin') || lowerMsg.includes('get started')) {
            return {
                text: "Let's get started! 🎯 Head to our Services page, pick what you need, and place your order. Or tell me what you need right here and I'll guide you step-by-step! 😊",
                options: ['View Services', 'Place Order', 'Talk to Human']
            };
        }

        // --- Track / Status ---
        if (lowerMsg.includes('track') || lowerMsg.includes('status') || lowerMsg.includes('progress') ||
            lowerMsg.includes('where is') || lowerMsg.includes('my order') || lowerMsg.includes('update')) {
            return {
                text: "You can track your order in real-time on the Orders page! 📋 Log in to see the latest status. Need help? I can connect you with our team on WhatsApp for a quick update 💬",
                options: ['Track Order', 'Contact Support', 'Talk to Human']
            };
        }

        // --- Payment / Refund ---
        if (lowerMsg.includes('payment') || lowerMsg.includes('pay') || lowerMsg.includes('upi') ||
            lowerMsg.includes('refund') || lowerMsg.includes('money back') || lowerMsg.includes('card') ||
            lowerMsg.includes('cancel') || lowerMsg.includes('checkout')) {
            return {
                text: "We accept all standard payment methods at checkout! 💳 Refunds are handled fairly based on work progress. For payment issues, I'll connect you with our team immediately 🤝",
                options: ['Place Order', 'Contact Support', 'Talk to Human']
            };
        }

        // --- Human support / Contact ---
        if (lowerMsg.includes('human') || lowerMsg.includes('support') || lowerMsg.includes('contact') ||
            lowerMsg.includes('talk to') || lowerMsg.includes('whatsapp') || lowerMsg.includes('call') ||
            lowerMsg.includes('phone') || lowerMsg.includes('email') || lowerMsg.includes('reach')) {
            return {
                text: "Of course! 🙋 Reach our human team anytime:\n📱 WhatsApp: +91 6284925684\n📧 Email: hello@sagedo.in\nWe usually respond within 2 hours! 💬",
                options: ['Open WhatsApp', 'Send Email', 'Continue Chat']
            };
        }

        // --- Revision / Change ---
        if (lowerMsg.includes('revision') || lowerMsg.includes('change') || lowerMsg.includes('edit') ||
            lowerMsg.includes('modify') || lowerMsg.includes('fix') || lowerMsg.includes('redo') ||
            lowerMsg.includes('not happy') || lowerMsg.includes('problem') || lowerMsg.includes('issue')) {
            return {
                text: "No worries! ✅ We offer revisions until you're 100% satisfied. If it takes more than 3 rounds, I'll escalate to a senior team member for priority handling. Your satisfaction is guaranteed! 🤝",
                options: ['Request Revision', 'Contact Support', 'Talk to Human']
            };
        }

        // --- Discount / Offer ---
        if (lowerMsg.includes('discount') || lowerMsg.includes('offer') || lowerMsg.includes('coupon') ||
            lowerMsg.includes('deal') || lowerMsg.includes('promo') || lowerMsg.includes('free') ||
            lowerMsg.includes('bonus') || lowerMsg.includes('trial')) {
            return {
                text: "We run special offers from time to time! 🎁 New users get a Welcome Bonus. For current promotions, check the Services page or ask our team on WhatsApp for exclusive deals! 💰",
                options: ['View Services', 'Check Offers', 'Talk to Human']
            };
        }

        // --- Thank you / Bye ---
        if (lowerMsg.includes('thank') || lowerMsg.includes('bye') || lowerMsg.includes('great') ||
            lowerMsg.includes('awesome') || lowerMsg.includes('good') || lowerMsg.includes('nice') ||
            lowerMsg.includes('cool') || lowerMsg.includes('ok') || lowerMsg.includes('sure')) {
            return {
                text: "You're welcome! 😊 It was great chatting with you. Come back anytime — I'm always here to help! Do share your experience with us 🙏",
                options: ['View Services', 'Give Feedback', 'Start New Chat']
            };
        }

        // --- Confused / Not sure ---
        if (lowerMsg.includes('confused') || lowerMsg.includes("don't know") || lowerMsg.includes('not sure') ||
            lowerMsg.includes('which') || lowerMsg.includes('suggest') || lowerMsg.includes('recommend') ||
            lowerMsg.includes('what should')) {
            return {
                text: "No worries! 🤔 Just describe what you're trying to accomplish — whether it's for your startup, business growth, or automation needs. I'll recommend the perfect service for you! Or I can connect you with our team for a free consultation 📧",
                options: ['Describe My Need', 'View Services', 'Talk to Human']
            };
        }

        // --- CATCH-ALL: Smart default (instead of "I don't know") ---
        return {
            text: "Great question! 🎯 SAGEDO offers 26+ B2B services powered by AI + Human precision — from websites to automation systems to marketing. Tell me more about what you need, or check out our Services page! I'm here to help 😊",
            options: ['Browse Services', 'Check Pricing', 'Talk to Human']
        };
    }

    // Clear conversation history for a session
    static clearHistory(userId: string): void {
        this.conversationHistory.delete(userId || 'anonymous');
    }
}
