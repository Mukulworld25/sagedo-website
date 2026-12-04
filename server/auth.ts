import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import type { Express, RequestHandler } from 'express';
import { storage } from './storage.js';
import { pool, isDatabaseConfigured } from './db.js';
import { sendVerificationEmail } from './email.js';
import { InsertUser } from '../shared/schema.js';

import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { authenticator } from 'otplib';
import qrcode from 'qrcode';

const SIGNED_COOKIE_NAME = 'sagedo_sess';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function signSessionPayload(payloadB64: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    for (const part of cookieHeader.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) out[key] = decodeURIComponent(val);
    }
    return out;
}

function serializeCookie(
    name: string,
    value: string,
    opts: { maxAgeSec: number; httpOnly: boolean; secure: boolean; sameSite: 'lax' | 'none' | 'strict'; path: string }
): string {
    const parts = [
        `${name}=${encodeURIComponent(value)}`,
        `Path=${opts.path}`,
        `Max-Age=${opts.maxAgeSec}`,
        `SameSite=${opts.sameSite.charAt(0).toUpperCase() + opts.sameSite.slice(1)}`,
    ];
    if (opts.httpOnly) parts.push('HttpOnly');
    if (opts.secure) parts.push('Secure');
    return parts.join('; ');
}

function decodeSignedSessionCookie(token: string | undefined, secret: string): Record<string, any> | null {
    if (!token) return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const payloadB64 = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expected = signSessionPayload(payloadB64, secret);
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }
    try {
        const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed !== 'object') return null;
        if (typeof parsed._exp === 'number' && Date.now() > parsed._exp) return null;
        return parsed;
    } catch {
        return null;
    }
}

/**
 * Stateless HMAC-signed cookie session middleware used only when DATABASE_URL is absent
 * (e.g. local mock testing without PostgreSQL), avoiding in-process MemoryStore on serverless.
 */
function createSignedCookieSessionMiddleware(secret: string, isHttps: boolean): RequestHandler {
    return (req: any, res: any, next: any) => {
        const cookies = parseCookieHeader(req.headers.cookie);
        const initial = decodeSignedSessionCookie(cookies[SIGNED_COOKIE_NAME], secret);
        let destroyed = false;
        let dirty = false;

        const sessionObj: any = {
            ...(initial || {}),
            cookie: {
                httpOnly: true,
                secure: isHttps,
                sameSite: 'lax' as const,
                maxAge: SESSION_MAX_AGE_MS,
            },
            regenerate(cb?: (err?: any) => void) {
                for (const key of Object.keys(sessionObj)) {
                    if (!['cookie', 'regenerate', 'save', 'destroy', 'reload', 'touch'].includes(key)) {
                        delete sessionObj[key];
                    }
                }
                req.sessionID = uuidv4();
                dirty = true;
                cb?.();
            },
            save(cb?: (err?: any) => void) {
                dirty = true;
                flushCookie();
                cb?.();
            },
            destroy(cb?: (err?: any) => void) {
                destroyed = true;
                dirty = true;
                for (const key of Object.keys(sessionObj)) {
                    if (!['cookie', 'regenerate', 'save', 'destroy', 'reload', 'touch'].includes(key)) {
                        delete sessionObj[key];
                    }
                }
                flushCookie();
                cb?.();
            },
            reload(cb?: (err?: any) => void) {
                cb?.();
            },
            touch() {
                dirty = true;
            },
        };

        const snapshotBefore = JSON.stringify(sessionObj);
        req.sessionID = initial?._sid || uuidv4();
        req.session = sessionObj;

        let flushed = false;
        const flushCookie = () => {
            if (flushed || res.headersSent) return;
            const snapshotAfter = JSON.stringify(sessionObj);
            if (!destroyed && !dirty && snapshotAfter === snapshotBefore) return;
            flushed = true;

            if (destroyed) {
                res.append('Set-Cookie', serializeCookie(SIGNED_COOKIE_NAME, '', {
                    maxAgeSec: 0,
                    httpOnly: true,
                    secure: isHttps,
                    sameSite: 'lax',
                    path: '/',
                }));
                return;
            }

            const dataToSign: Record<string, any> = {
                _sid: req.sessionID,
                _exp: Date.now() + SESSION_MAX_AGE_MS,
            };
            for (const [k, v] of Object.entries(sessionObj)) {
                if (typeof v !== 'function' && k !== 'cookie' && k !== '_sid' && k !== '_exp') {
                    dataToSign[k] = v;
                }
            }
            const payloadB64 = Buffer.from(JSON.stringify(dataToSign), 'utf8').toString('base64url');
            const sig = signSessionPayload(payloadB64, secret);
            res.append('Set-Cookie', serializeCookie(SIGNED_COOKIE_NAME, `${payloadB64}.${sig}`, {
                maxAgeSec: Math.floor(SESSION_MAX_AGE_MS / 1000),
                httpOnly: true,
                secure: isHttps,
                sameSite: 'lax',
                path: '/',
            }));
        };

        const origEnd = res.end.bind(res);
        res.end = function (...args: any[]) {
            flushCookie();
            return origEnd(...args);
        };

        next();
    };
}

// Session setup
export function setupAuth(app: Express) {
    const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
    const isProduction = isVercel || process.env.NODE_ENV === 'production';

    if (isProduction && !process.env.SESSION_SECRET) {
        console.error('⚠️ SESSION_SECRET is not set in production/Vercel environment.');
    }

    const sessionSecret = process.env.SESSION_SECRET || 'dev-secret-change-in-production';

    console.log('Session config:', {
        isProduction,
        store: isDatabaseConfigured ? 'postgres' : 'signed-cookie',
        NODE_ENV: process.env.NODE_ENV,
        VERCEL_ENV: process.env.VERCEL_ENV,
    });

    if (isDatabaseConfigured) {
        const pgStore = connectPg(session);
        app.use(session({
            store: new pgStore({
                pool, // Shared pooled Postgres client (Supabase Supavisor)
                createTableIfMissing: !isVercel,
                pruneSessionInterval: isVercel ? false : 900,
                tableName: 'sessions',
            }),
            secret: sessionSecret,
            resave: false,
            saveUninitialized: false,
            proxy: true, // Required behind Vercel reverse proxy
            cookie: {
                httpOnly: true,
                secure: isProduction, // Secure cookies on Vercel HTTPS (preview + production)
                sameSite: 'lax', // Same-origin Vercel architecture works seamlessly with Lax (including OAuth GET callbacks)
                maxAge: SESSION_MAX_AGE_MS,
            },
        }));
    } else {
        app.use(createSignedCookieSessionMiddleware(sessionSecret, isProduction));
    }

    // Passport Init
    app.use(passport.initialize());
    app.use(passport.session());

    passport.serializeUser((user: any, done) => {
        done(null, user.id);
    });

    passport.deserializeUser(async (id: string, done) => {
        try {
            // Removed hardcoded admin check - admin should act as real user in DB
            // if (id === 'admin') { ... }
            const user = await storage.getUser(id);
            done(null, user);
        } catch (err) {
            done(err);
        }
    });

    // Google Strategy (Fail-safe: Only if keys exist)
    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
        passport.use(new GoogleStrategy({
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: "/api/auth/google/callback",
            passReqToCallback: true
        }, async (req: any, accessToken: string, refreshToken: string, profile: any, done: any) => {
            try {
                // Check if user exists by Google ID
                let user = await storage.getUserByGoogleId(profile.id);

                // If not, check by email
                if (!user && profile.emails && profile.emails[0]) {
                    const email = profile.emails[0].value;
                    const existingUser = await storage.getUserByEmail(email);

                    if (existingUser) {
                        // Link Google ID to existing user
                        user = await storage.upsertUser({ ...existingUser, googleId: profile.id } as any);
                    } else {
                        // Create new user
                        const userData: any = {
                            email,
                            name: profile.displayName,
                            googleId: profile.id,
                            passwordHash: '', // No password for social login
                            tokenBalance: 0,
                            hasGoldenTicket: true,
                            hasWelcomeBonus: true,
                            isEmailVerified: true, // Trusted provider
                            verificationToken: uuidv4()
                        };
                        user = await storage.createUser(userData);
                        await sendVerificationEmail(email, profile.displayName, userData.verificationToken).catch(console.error);
                    }
                }
                return done(null, user);
            } catch (err) {
                return done(err as any);
            }
        }));
    }

    // GitHub Strategy (Fail-safe)
    if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
        passport.use(new GitHubStrategy({
            clientID: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
            callbackURL: "/api/auth/github/callback"
        }, async (accessToken: any, refreshToken: any, profile: any, done: any) => {
            try {
                let user = await storage.getUserByGithubId(profile.id);

                if (!user && profile.emails && profile.emails[0]) {
                    const email = profile.emails[0].value;
                    const existingUser = await storage.getUserByEmail(email);

                    if (existingUser) {
                        user = await storage.upsertUser({ ...existingUser, githubId: profile.id } as any);
                    } else {
                        const userData: any = {
                            email,
                            name: profile.displayName || profile.username,
                            githubId: profile.id,
                            passwordHash: '',
                            tokenBalance: 0,
                            hasGoldenTicket: true,
                            hasWelcomeBonus: true,
                            isEmailVerified: true,
                            verificationToken: uuidv4()
                        };
                        user = await storage.createUser(userData);
                        await sendVerificationEmail(email, userData.name, userData.verificationToken).catch(console.error);
                    }
                }
                return done(null, user);
            } catch (err) {
                return done(err);
            }
        }));
    }
}

// Customer Registration
export async function registerCustomer(email: string, password: string, name: string) {
    // Check if user exists
    // SECURITY: Normalize email to prevent alias abuse (e.g. gmail+1)
    // Remove dots before @, remove everything after + before @
    const normalizeEmail = (e: string) => {
        const [local, domain] = e.split('@');
        if (!domain) return e;
        if (domain.toLowerCase() === 'gmail.com' || domain.toLowerCase() === 'googlemail.com') {
            // Gmail specific: dots ignored, + ignored
            let cleanLocal = local.split('+')[0].replace(/\./g, '');
            return `${cleanLocal}@${domain}`;
        }
        return e;
    };

    const normalizedEmail = normalizeEmail(email);

    // Check if user exists (using normalized email lookup would be ideal, but for now strict check)
    // Actually, we should check if THIS email (normalized) matches any existing usage.
    // Since we store raw emails, checking 'normalized' against 'raw' is hard without scanning.
    // BETTER FIX: Check if 'isEmailUsed' (used_emails table) has this normalized email?

    const existingUser = await storage.getUserByEmail(email);
    if (existingUser) {
        throw new Error('Email already registered');
    }

    // Check if this email (NORMALIZED) has previously used welcome bonus
    // We update 'isEmailUsed' to use normalized emails? Or just normalize here.
    const emailPreviouslyUsed = await storage.isEmailUsed(normalizedEmail);

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user - Golden Ticket on first signup, tokens start at 0 (must be earned)
    // Cast to any to bypass strict type checking for now, or use InsertUser
    const userData: any = {
        id: uuidv4(),
        email,
        passwordHash,
        name,
        isAdmin: false,
        tokenBalance: 0,
        hasGoldenTicket: emailPreviouslyUsed ? false : true,
        hasWelcomeBonus: emailPreviouslyUsed ? false : true,
        isEmailVerified: true, // No email verification gate — let users in immediately
        verificationToken: uuidv4(),
    };

    const user = await storage.createUser(userData);

    // Mark email as used for future abuse prevention
    if (!emailPreviouslyUsed) {
        await storage.markEmailUsed(normalizedEmail, 'welcome_bonus');
    }

    return user;
}

// Customer/Admin Login
export async function loginUser(email: string, password: string) {
    // Check if admin
    if (email === process.env.ADMIN_EMAIL) {
        const isValid = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH!);
        if (!isValid) throw new Error('Invalid credentials');

        // Check if admin user exists in DB, if not create one
        let adminUser = await storage.getUser('admin');
        if (!adminUser) {
            console.log('Creating initial Admin user in DB...');
            adminUser = await storage.createUser({
                id: 'admin',
                email: process.env.ADMIN_EMAIL!,
                passwordHash: process.env.ADMIN_PASSWORD_HASH!, // Store hash for consistency
                name: 'Admin',
                isAdmin: true,
                tokenBalance: 0,
                hasGoldenTicket: true,
                hasWelcomeBonus: true,
                isEmailVerified: true,
                isOnboardingCompleted: false // Allow admin to do onboarding once
            });
        }
        return adminUser;
    }

    // Check customer
    const user = await storage.getUserByEmail(email);
    if (!user) throw new Error('Invalid credentials');

    const isValid = await bcrypt.compare(password, user.passwordHash || '');
    if (!isValid) throw new Error('Invalid credentials');

    return user;
}

// Middleware
export const isAuthenticated: RequestHandler = (req: any, res, next) => {
    if (req.session.user) return next();
    res.status(401).json({ message: 'Unauthorized' });
};

// 2FA Helpers
export const generate2FASecret = () => authenticator.generateSecret();

export const generate2FAQRCode = async (email: string, secret: string) => {
    const otpauth = authenticator.keyuri(email, 'SAGEDO AI', secret);
    return await qrcode.toDataURL(otpauth);
};

export const verify2FAToken = (token: string, secret: string) => authenticator.verify({ token, secret });

export const isAdmin: RequestHandler = (req: any, res, next) => {
    if (req.session.user?.isAdmin) return next();
    res.status(403).json({ message: 'Forbidden: Admin access required' });
};
