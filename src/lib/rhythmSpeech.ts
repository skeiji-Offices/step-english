import { RhythmToken } from "@/data/sceneSets";

export interface WordBoundary {
    text: string;
    offsetMs: number;
    durationMs: number;
}

interface TtsCacheEntry {
    audioBytes: ArrayBuffer;
    boundaries: WordBoundary[];
}

const memoryCache = new Map<string, TtsCacheEntry>();

let sharedAudioCtx: AudioContext | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeSessionId = 0;
let activeTimers: number[] = [];

function clearTimers() {
    for (const id of activeTimers) {
        window.clearTimeout(id);
    }
    activeTimers = [];
}

function scheduleTimer(fn: () => void, ms: number): number {
    const id = window.setTimeout(fn, ms);
    activeTimers.push(id);
    return id;
}

function getAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
}

/** Synthesize a clean, soft woodblock beat pulse scheduled at exact AudioContext time */
export function playBeatPulse(strong: boolean, atTime?: number) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = atTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (strong) {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(165, now + 0.075);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.035);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.035, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
}

export function stopAllSpeech() {
    activeSessionId += 1;
    clearTimers();
    if (activeSourceNode) {
        try {
            activeSourceNode.onended = null;
            activeSourceNode.stop();
        } catch {
            // ignore
        }
        activeSourceNode = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
        }
    }
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
    const binary = window.atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

async function fetchNeuralTts(
    text: string,
    rate: number = 1.0,
    voice: string = "en-US-AriaNeural"
): Promise<TtsCacheEntry> {
    const normalizedRate = Math.round(rate * 20) / 20;
    const key = `${voice}|${normalizedRate}|${text}`;
    const hit = memoryCache.get(key);
    if (hit) return hit;

    const res = await fetch("/english/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, rate: normalizedRate, voice }),
    });
    if (!res.ok) {
        throw new Error(`TTS API failed (${res.status})`);
    }
    const data = (await res.json()) as {
        audioBase64: string;
        boundaries: WordBoundary[];
    };
    const entry: TtsCacheEntry = {
        audioBytes: base64ToArrayBuffer(data.audioBase64),
        boundaries: data.boundaries ?? [],
    };
    memoryCache.set(key, entry);
    return entry;
}

function normalizeWord(s: string): string {
    return s.toLowerCase().replace(/[^a-z0-9']/g, "");
}

/**
 * Align each millisecond WordBoundary from Neural TTS to the corresponding RhythmToken index.
 */
function alignBoundariesToTokens(
    boundaries: WordBoundary[],
    tokens: RhythmToken[]
): Array<{ boundary: WordBoundary; tokenIndex: number; strong: boolean; isFirstInToken: boolean }> {
    // Expand tokens into individual normalized words pointing back to tokenIndex
    const flatTokenWords: Array<{ word: string; tokenIndex: number; strong: boolean }> = [];
    tokens.forEach((tok, idx) => {
        const parts = tok.text.split(/\s+/).map(normalizeWord).filter(Boolean);
        for (const p of parts) {
            flatTokenWords.push({ word: p, tokenIndex: idx, strong: tok.strong });
        }
    });

    const aligned: Array<{
        boundary: WordBoundary;
        tokenIndex: number;
        strong: boolean;
        isFirstInToken: boolean;
    }> = [];

    let cursor = 0;
    let lastTokIdx = -1;

    for (const b of boundaries) {
        const bw = normalizeWord(b.text);
        if (!bw) continue;

        // Look ahead a few words for an exact match (handles contractions/punctuation gracefully)
        let matchPos = -1;
        for (let k = cursor; k < Math.min(flatTokenWords.length, cursor + 4); k++) {
            if (
                flatTokenWords[k].word === bw ||
                flatTokenWords[k].word.startsWith(bw) ||
                bw.startsWith(flatTokenWords[k].word)
            ) {
                matchPos = k;
                break;
            }
        }
        if (matchPos === -1 && cursor < flatTokenWords.length) {
            matchPos = cursor;
        }
        if (matchPos !== -1) {
            const matched = flatTokenWords[matchPos];
            aligned.push({
                boundary: b,
                tokenIndex: matched.tokenIndex,
                strong: matched.strong,
                isFirstInToken: matched.tokenIndex !== lastTokIdx,
            });
            lastTokIdx = matched.tokenIndex;
            cursor = matchPos + 1;
        }
    }

    return aligned;
}

/** Browser TTS fallback only if /api/tts is unavailable */
function fallbackBrowserSpeak(text: string, rate: number, onEnd?: () => void) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onEnd?.();
        return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = rate;
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
}

/**
 * Play smooth, continuous Neural TTS audio (`en-US-AriaNeural`).
 *
 * When `emphasizeRhythm: true`:
 * - Plays the EXACT SAME buttery-smooth single-breath native audio (ZERO pauses, ZERO choppiness!)
 * - Applies a smooth Web Audio `GainNode` dynamic envelope timed to the exact millisecond
 *   of every word: weak function words softly duck down (0.34x) while strong content words
 *   bloom crisply (1.35x) with a sample-accurate woodblock beat pulse & visual bounce!
 */
async function playNeuralCore(
    text: string,
    rate: number,
    options?: {
        tokens?: RhythmToken[];
        emphasizeRhythm?: boolean;
        withBeat?: boolean;
        onTokenChange?: (index: number | null) => void;
        onEnd?: () => void;
    }
) {
    stopAllSpeech();
    const session = activeSessionId;
    const ctx = getAudioContext();

    try {
        const entry = await fetchNeuralTts(text, rate);
        if (session !== activeSessionId) return;

        if (!ctx) {
            fallbackBrowserSpeak(text, rate, options?.onEnd);
            return;
        }
        if (ctx.state === "suspended") {
            await ctx.resume();
        }
        if (session !== activeSessionId) return;

        // Decode a copy of the cached ArrayBuffer (decodeAudioData detaches its input buffer)
        const audioBuffer = await ctx.decodeAudioData(entry.audioBytes.slice(0));
        if (session !== activeSessionId) return;

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        activeSourceNode = source;

        const gainNode = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -10;
        compressor.knee.value = 12;
        compressor.ratio.value = 4;

        source.connect(gainNode);
        gainNode.connect(compressor);
        compressor.connect(ctx.destination);

        const startTime = ctx.currentTime + 0.03;
        gainNode.gain.setValueAtTime(1.0, startTime);

        const aligned =
            options?.tokens && entry.boundaries.length > 0
                ? alignBoundariesToTokens(entry.boundaries, options.tokens)
                : [];

        if (aligned.length > 0) {
            for (const item of aligned) {
                const offsetSec = item.boundary.offsetMs / 1000;
                const tWord = startTime + offsetSec;

                // Smooth GainNode ducking/boosting for crystal-clear yet 100% natural rhythm emphasis!
                if (options?.emphasizeRhythm) {
                    const targetGain = item.strong ? 1.42 : 0.30;
                    // Smooth 22ms exponential ramp -> zero clicks, zero choppiness!
                    gainNode.gain.setTargetAtTime(targetGain, Math.max(startTime, tWord - 0.015), 0.022);
                }

                // Sample-accurate soft beat pulse on strong content words
                if (options?.withBeat && item.strong && item.isFirstInToken) {
                    playBeatPulse(true, tWord);
                }

                // Schedule exact UI highlight
                if (item.isFirstInToken && options?.onTokenChange) {
                    const delayMs = Math.max(0, Math.round(offsetSec * 1000) + 25);
                    scheduleTimer(() => {
                        if (session !== activeSessionId) return;
                        options.onTokenChange?.(item.tokenIndex);
                    }, delayMs);
                }
            }
        }

        source.onended = () => {
            if (session !== activeSessionId) return;
            clearTimers();
            activeSourceNode = null;
            options?.onTokenChange?.(null);
            options?.onEnd?.();
        };

        source.start(startTime);
    } catch (e) {
        console.warn("Neural TTS unavailable, falling back to browser speech:", e);
        if (session !== activeSessionId) return;
        fallbackBrowserSpeak(text, rate, () => {
            if (session !== activeSessionId) return;
            options?.onTokenChange?.(null);
            options?.onEnd?.();
        });
    }
}

/** Play smooth natural native English sentence (Neural TTS) */
export function speakNaturalSentence(
    text: string,
    rate: number = 1.0,
    options?: {
        tokens?: RhythmToken[];
        withBeat?: boolean;
        onTokenChange?: (index: number | null) => void;
        onEnd?: () => void;
    }
) {
    void playNeuralCore(text, rate, {
        ...options,
        emphasizeRhythm: false,
    });
}

/**
 * Play smooth continuous native English sentence with dynamic GainNode strong/weak contrast
 * + millisecond-accurate beat pulse & visual word highlight!
 */
export function speakExaggeratedRhythm(
    tokens: RhythmToken[],
    baseRate: number = 1.0,
    options?: {
        fullText?: string;
        withBeat?: boolean;
        onTokenChange?: (index: number | null) => void;
        onEnd?: () => void;
    }
) {
    const text = options?.fullText ?? tokens.map((t) => t.text).join(" ");
    void playNeuralCore(text, baseRate, {
        tokens,
        emphasizeRhythm: true,
        withBeat: options?.withBeat ?? true,
        onTokenChange: options?.onTokenChange,
        onEnd: options?.onEnd,
    });
}
