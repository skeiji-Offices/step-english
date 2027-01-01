import { NextResponse } from "next/server";
import crypto from "node:crypto";
import os from "node:os";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface WordBoundary {
    text: string;
    offsetMs: number;
    durationMs: number;
}

const ALLOWED_VOICES = new Set([
    "en-US-AriaNeural",
    "en-US-JennyNeural",
    "en-US-GuyNeural",
    "en-US-AndrewMultilingualNeural",
]);

const MAX_TEXT_LENGTH = 500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 45;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateToPercentString(rate: number): string {
    const clamped = Math.max(0.6, Math.min(1.4, rate));
    const pct = Math.round((clamped - 1.0) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

/** Escape XML special chars to prevent SSML injection in msedge-tts _SSMLTemplate */
function escapeXml(input: string): string {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function isAllowedOrigin(request: Request): boolean {
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite === "same-origin") return true;

    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const candidate = origin || referer;
    if (!candidate) {
        // Allow direct non-browser calls only in local development
        return process.env.NODE_ENV === "development";
    }

    try {
        const parsed = new URL(candidate);
        const host = parsed.hostname.toLowerCase();

        if (process.env.NODE_ENV !== "production") {
            if (host === "localhost" || host === "127.0.0.1") return true;
        }
        if (host === "step-english-teal.vercel.app") return true;
        if (host === "step-english.hirogeru.net") return true;
        if (host === "study.hirogeru.net") return true;
        if (
            (host.startsWith("step-english-") || host.startsWith("step-study-")) &&
            host.endsWith("-ksato-offices-projects.vercel.app")
        ) {
            return true;
        }

        const requestHost = request.headers.get("host")?.split(":")[0]?.toLowerCase();
        const forwardedHost = request.headers
            .get("x-forwarded-host")
            ?.split(",")[0]
            ?.split(":")[0]
            ?.trim()
            ?.toLowerCase();
        if (requestHost && host === requestHost) return true;
        if (forwardedHost && host === forwardedHost) return true;
        return false;
    } catch {
        return false;
    }
}

function checkRateLimit(request: Request): { allowed: boolean; retryAfterSec: number } {
    const forwarded = request.headers.get("x-forwarded-for");
    const ip =
        forwarded?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip")?.trim() ||
        "unknown";
    const now = Date.now();

    // Periodic cleanup to avoid unbounded memory growth
    if (rateBuckets.size > 1000) {
        for (const [k, v] of rateBuckets.entries()) {
            if (v.resetAt <= now) rateBuckets.delete(k);
        }
    }

    const existing = rateBuckets.get(ip);
    if (!existing || existing.resetAt <= now) {
        rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
        return { allowed: true, retryAfterSec: 0 };
    }

    if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
        return {
            allowed: false,
            retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
}

export async function POST(request: Request) {
    if (!isAllowedOrigin(request)) {
        return NextResponse.json(
            { error: "Forbidden origin." },
            { status: 403 }
        );
    }

    const rateCheck = checkRateLimit(request);
    if (!rateCheck.allowed) {
        return NextResponse.json(
            { error: "Too many requests. Please try again shortly." },
            {
                status: 429,
                headers: { "Retry-After": String(rateCheck.retryAfterSec) },
            }
        );
    }

    try {
        const body = await request.json();
        const rawText = typeof body?.text === "string" ? body.text : "";
        // Strip control characters and collapse excessive whitespace
        const text = rawText
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
            .replace(/\s+/g, " ")
            .trim();
        const rateNum =
            typeof body?.rate === "number" && Number.isFinite(body.rate)
                ? body.rate
                : 1.0;
        const requestedVoice =
            typeof body?.voice === "string" && ALLOWED_VOICES.has(body.voice)
                ? body.voice
                : "en-US-AriaNeural";

        if (!text || text.length > MAX_TEXT_LENGTH) {
            return NextResponse.json(
                { error: `Text must be between 1 and ${MAX_TEXT_LENGTH} characters.` },
                { status: 400 }
            );
        }

        const safeSsmlText = escapeXml(text);
        const rateStr = rateToPercentString(rateNum);
        const hash = crypto
            .createHash("sha256")
            .update(`${requestedVoice}|${rateStr}|${text}`)
            .digest("hex")
            .slice(0, 24);

        const cacheDir = process.env.VERCEL
            ? path.join(os.tmpdir(), "step-english-tts-cache")
            : path.join(process.cwd(), ".tts-cache");
        const cachedMp3 = path.join(cacheDir, `${hash}.mp3`);
        const cachedMeta = path.join(cacheDir, `${hash}.json`);

        // Serve from cache immediately if available
        try {
            const [mp3Buf, metaRaw] = await Promise.all([
                readFile(cachedMp3),
                readFile(cachedMeta, "utf-8"),
            ]);
            const boundaries = JSON.parse(metaRaw) as WordBoundary[];
            return NextResponse.json({
                audioBase64: mp3Buf.toString("base64"),
                mimeType: "audio/mpeg",
                boundaries,
                cached: true,
            });
        } catch {
            // Cache miss -> synthesize via Microsoft Edge Neural TTS
        }

        await mkdir(cacheDir, { recursive: true });
        const tmpDir = path.join(
            cacheDir,
            `tmp_${hash}_${crypto.randomBytes(4).toString("hex")}`
        );
        await mkdir(tmpDir, { recursive: true });

        const tts = new MsEdgeTTS({
            connectionTimeoutMs: 12000,
            synthesisTimeoutMs: 20000,
        });
        try {
            await tts.setMetadata(
                requestedVoice,
                OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
                { wordBoundaryEnabled: true }
            );
            const { audioFilePath, metadataFilePath } = await tts.toFile(
                tmpDir,
                safeSsmlText,
                { rate: rateStr }
            );

            const mp3Buf = await readFile(audioFilePath);
            const boundaries: WordBoundary[] = [];

            if (metadataFilePath) {
                try {
                    const rawMeta = JSON.parse(
                        await readFile(metadataFilePath, "utf-8")
                    ) as {
                        Metadata?: Array<{
                            Type?: string;
                            Data?: {
                                Offset?: number;
                                Duration?: number;
                                text?: { Text?: string };
                            };
                        }>;
                    };
                    for (const entry of rawMeta.Metadata ?? []) {
                        if (entry.Type === "WordBoundary" && entry.Data?.text?.Text) {
                            boundaries.push({
                                text: entry.Data.text.Text,
                                offsetMs: Math.round((entry.Data.Offset ?? 0) / 10000),
                                durationMs: Math.round((entry.Data.Duration ?? 0) / 10000),
                            });
                        }
                    }
                } catch {
                    // Metadata parsing optional
                }
            }

            await Promise.all([
                writeFile(cachedMp3, mp3Buf),
                writeFile(cachedMeta, JSON.stringify(boundaries), "utf-8"),
            ]);

            return NextResponse.json({
                audioBase64: mp3Buf.toString("base64"),
                mimeType: "audio/mpeg",
                boundaries,
                cached: false,
            });
        } finally {
            tts.close();
            await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
        }
    } catch (error) {
        console.error("[/api/tts] Synthesis error:", error);
        return NextResponse.json(
            { error: "Failed to synthesize speech." },
            { status: 500 }
        );
    }
}
