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

function rateToPercentString(rate: number): string {
    const clamped = Math.max(0.6, Math.min(1.4, rate));
    const pct = Math.round((clamped - 1.0) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const text = typeof body?.text === "string" ? body.text.trim() : "";
        const rateNum = typeof body?.rate === "number" ? body.rate : 1.0;
        const requestedVoice =
            typeof body?.voice === "string" && ALLOWED_VOICES.has(body.voice)
                ? body.voice
                : "en-US-AriaNeural";

        if (!text || text.length > 800) {
            return NextResponse.json(
                { error: "Text must be between 1 and 800 characters." },
                { status: 400 }
            );
        }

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

        // Serve from disk cache immediately if available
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
        const tmpDir = path.join(cacheDir, `tmp_${hash}_${Date.now()}`);
        await mkdir(tmpDir, { recursive: true });

        const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 20000 });
        try {
            await tts.setMetadata(
                requestedVoice,
                OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
                { wordBoundaryEnabled: true }
            );
            const { audioFilePath, metadataFilePath } = await tts.toFile(tmpDir, text, {
                rate: rateStr,
            });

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

            // Persist cleanly to cache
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
        const message = error instanceof Error ? error.message : String(error);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
