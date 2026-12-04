"use client";

import { useEffect, useState } from "react";
import { Music, Square, Volume2, Zap } from "lucide-react";
import { RhythmToken } from "@/data/sceneSets";
import {
    speakExaggeratedRhythm,
    speakNaturalSentence,
    stopAllSpeech,
} from "@/lib/rhythmSpeech";

export function speakEnglishWithRate(text: string, rate: number = 0.98) {
    speakNaturalSentence(text, rate);
}

interface RhythmSentenceProps {
    tokens: RhythmToken[];
    /** Hide target token text (e.g. during Beat Listening test) */
    hideTarget?: boolean;
    /** Show syllable stress notation like BREAK-fast */
    showStressSyllables?: boolean;
    /** Optional full sentence text for speech playback */
    fullText?: string;
    /** Playback speed for TTS */
    rate?: number;
    /** Show beat-along practice buttons */
    enableBeatPractice?: boolean;
    /** Compact sizing for cards */
    compact?: boolean;
}

export default function RhythmSentence({
    tokens,
    hideTarget = false,
    showStressSyllables = true,
    fullText,
    rate = 1.0,
    enableBeatPractice = false,
    compact = false,
}: RhythmSentenceProps) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [playingMode, setPlayingMode] = useState<"none" | "exaggerated" | "natural">("none");

    useEffect(() => {
        return () => {
            stopAllSpeech();
        };
    }, []);

    const handleStop = () => {
        stopAllSpeech();
        setActiveIndex(null);
        setPlayingMode("none");
    };

    const handlePlayExaggerated = () => {
        if (playingMode === "exaggerated") {
            handleStop();
            return;
        }
        setPlayingMode("exaggerated");
        speakExaggeratedRhythm(tokens, rate, {
            fullText,
            withBeat: true,
            onTokenChange: (i) => setActiveIndex(i),
            onEnd: () => {
                setActiveIndex(null);
                setPlayingMode("none");
            },
        });
    };

    const handlePlayNatural = () => {
        if (!fullText) return;
        if (playingMode === "natural") {
            handleStop();
            return;
        }
        setPlayingMode("natural");
        speakNaturalSentence(fullText, rate, {
            tokens,
            withBeat: false,
            onTokenChange: (i) => setActiveIndex(i),
            onEnd: () => {
                setActiveIndex(null);
                setPlayingMode("none");
            },
        });
    };

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-end gap-x-2 gap-y-2.5 leading-none">
                {tokens.map((tok, idx) => {
                    const isActive = activeIndex === idx;
                    const display =
                        hideTarget && tok.isTarget
                            ? "★ _____"
                            : showStressSyllables && tok.stressDisplay
                            ? tok.stressDisplay
                            : tok.text;

                    if (tok.strong) {
                        return (
                            <span
                                key={idx}
                                className={`inline-flex flex-col items-center transition-transform duration-150 ${
                                    isActive ? "scale-115 -translate-y-0.5" : ""
                                }`}
                            >
                                <span
                                    className={`mb-1 rounded-full transition-all ${
                                        isActive
                                            ? "w-2.5 h-2.5 bg-brand-orange shadow-[0_0_12px_rgba(234,88,12,0.95)]"
                                            : tok.isTarget
                                            ? "w-2 h-2 bg-brand-yellow"
                                            : "w-1.5 h-1.5 bg-brand-blue"
                                    }`}
                                    title="強いビート（内容語）"
                                />
                                <span
                                    className={`font-black tracking-wide px-1.5 py-0.5 rounded-lg border transition-colors ${
                                        compact ? "text-sm sm:text-base" : "text-base sm:text-lg"
                                    } ${
                                        hideTarget && tok.isTarget
                                            ? "bg-brand-orange/25 text-brand-yellow border-brand-orange/70"
                                            : tok.isTarget
                                            ? "bg-brand-orange/20 text-brand-yellow border-brand-orange/50"
                                            : "bg-gray-800/90 text-white border-gray-600/80"
                                    } ${
                                        isActive ? "ring-2 ring-brand-orange bg-brand-orange/35" : ""
                                    }`}
                                >
                                    {display}
                                </span>
                            </span>
                        );
                    }

                    return (
                        <span
                            key={idx}
                            className={`inline-flex flex-col items-center pb-1 transition-all ${
                                isActive
                                    ? "opacity-100 text-gray-200 scale-105"
                                    : "opacity-55 text-gray-400"
                            }`}
                            title="弱いビート（機能語：小さく短く）"
                        >
                            <span className="mb-1 text-[8px] leading-none text-gray-500">·</span>
                            <span className={compact ? "text-[11px] font-medium" : "text-xs font-medium"}>
                                {display}
                            </span>
                        </span>
                    );
                })}
            </div>

            {enableBeatPractice && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                        type="button"
                        onClick={handlePlayExaggerated}
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-full border transition ${
                            playingMode === "exaggerated"
                                ? "bg-brand-orange text-white border-brand-orange shadow-md"
                                : "bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/50"
                        }`}
                    >
                        {playingMode === "exaggerated" ? (
                            <Square size={12} fill="currentColor" />
                        ) : (
                            <Zap size={13} />
                        )}
                        {playingMode === "exaggerated"
                            ? "停止"
                            : "強弱くっきり強調（ビート付）"}
                    </button>

                    {fullText && (
                        <button
                            type="button"
                            onClick={handlePlayNatural}
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition ${
                                playingMode === "natural"
                                    ? "bg-brand-blue text-white border-brand-blue"
                                    : "bg-gray-800 hover:bg-gray-700 text-gray-200 border-gray-600"
                            }`}
                        >
                            {playingMode === "natural" ? (
                                <Square size={12} fill="currentColor" />
                            ) : (
                                <Volume2 size={13} />
                            )}
                            {playingMode === "natural"
                                ? "停止"
                                : `自然連続読み (${rate}x)`}
                        </button>
                    )}

                    {playingMode === "exaggerated" && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-bold">
                            <Music size={12} className="animate-pulse" />
                            強＝大・高・長 / 弱＝小・低・速
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
