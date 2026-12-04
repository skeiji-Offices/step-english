"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
    CheckCircle2,
    Volume2,
    Sparkles,
    ArrowRight,
    Ear,
    Lightbulb,
    Square,
} from "lucide-react";
import {
    LISTENING_EXAMPLE_LESSONS,
    ListeningExampleLesson,
} from "@/data/listeningData";
import RhythmSentence, {
    speakEnglishWithRate,
} from "@/components/scene/RhythmSentence";
import {
    speakNaturalSentence,
    stopAllSpeech,
} from "@/lib/rhythmSpeech";

interface ListeningExamplesSectionProps {
    completedExamples: string[];
    onCompleteExample: (exampleId: string) => void;
    onStartPractice: () => void;
}

export default function ListeningExamplesSection({
    completedExamples,
    onCompleteExample,
    onStartPractice,
}: ListeningExamplesSectionProps) {
    const [activeIdx, setActiveIdx] = useState(0);
    const [isPlayingFlat, setIsPlayingFlat] = useState(false);
    const [activeFlatWordIdx, setActiveFlatWordIdx] = useState<number | null>(null);

    const lesson: ListeningExampleLesson = LISTENING_EXAMPLE_LESSONS[activeIdx];
    const isCompleted = completedExamples.includes(lesson.id);
    const allCompleted = LISTENING_EXAMPLE_LESSONS.every((l) =>
        completedExamples.includes(l.id)
    );

    const stopFlatDemo = () => {
        stopAllSpeech();
        setIsPlayingFlat(false);
        setActiveFlatWordIdx(null);
    };

    useEffect(() => {
        return () => stopAllSpeech();
    }, []);

    /**
     * Speaks the exact same sentence with the same smooth Neural voice,
     * but separated evenly word-by-word (every function word pronounced fully at equal strength)
     * so learners hear a fair, realistic contrast against natural stress-timed rhythm.
     */
    const playFlatDemo = (words: string[]) => {
        if (isPlayingFlat) {
            stopFlatDemo();
            return;
        }
        const cleaned = words.map((w) => w.replace(/[.,!?]+$/g, ""));
        // Standalone "a" between commas is read as the letter "A" (ei) by TTS;
        // send "uh" to TTS only so it pronounces the article "a" naturally as /ə/ (ア).
        const spokenWords = cleaned.map((w) =>
            w.toLowerCase() === "a" ? "uh" : w
        );
        const flatText = spokenWords.join(", ") + ".";
        const flatTokens = spokenWords.map((w) => ({ text: w, strong: true }));

        setIsPlayingFlat(true);
        setActiveFlatWordIdx(null);

        speakNaturalSentence(flatText, 1.05, {
            tokens: flatTokens,
            withBeat: false,
            onTokenChange: (i) => setActiveFlatWordIdx(i),
            onEnd: () => {
                setIsPlayingFlat(false);
                setActiveFlatWordIdx(null);
            },
        });
    };

    const handleMarkDone = () => {
        stopFlatDemo();
        onCompleteExample(lesson.id);
        if (activeIdx + 1 < LISTENING_EXAMPLE_LESSONS.length) {
            setActiveIdx((i) => i + 1);
        }
    };

    return (
        <section className="space-y-4">
            {/* Step Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {LISTENING_EXAMPLE_LESSONS.map((item, idx) => {
                    const done = completedExamples.includes(item.id);
                    const active = idx === activeIdx;
                    return (
                        <button
                            key={item.id}
                            onClick={() => {
                                stopFlatDemo();
                                setActiveIdx(idx);
                            }}
                            className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1 ${
                                active
                                    ? "bg-amber-500/20 border-amber-400 text-white shadow-lg"
                                    : done
                                    ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-200 hover:bg-emerald-950/60"
                                    : "bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200"
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-black">
                                    STEP {item.stepNumber}
                                </span>
                                {done && (
                                    <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                                )}
                            </div>
                            <span className="text-xs font-bold line-clamp-1">
                                {item.badge.replace(/^例題 \d+：/, "")}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Active Example Card */}
            <motion.div
                key={lesson.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gray-800 rounded-3xl border border-gray-700 p-5 sm:p-6 space-y-5 shadow-xl"
            >
                <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                        <Ear size={13} />
                        {lesson.badge}
                    </span>
                    <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
                        {lesson.titleJa}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                        {lesson.whyItMattersJa}
                    </p>
                </div>

                {/* Comparison 1: Flat (Japanese-like) */}
                <div className="bg-gray-900/70 rounded-2xl p-4 border border-rose-500/30 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-rose-300">
                            ✕ 日本語っぽい均等リズム（1語ずつ同じ強さ）
                        </span>
                        <button
                            type="button"
                            onClick={() => playFlatDemo(lesson.flatWords)}
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition ${
                                isPlayingFlat
                                    ? "bg-rose-600 text-white border-rose-500"
                                    : "bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-400/40"
                            }`}
                        >
                            {isPlayingFlat ? (
                                <Square size={12} fill="currentColor" />
                            ) : (
                                <Volume2 size={13} />
                            )}
                            {isPlayingFlat ? "停止" : "均等読みで聞いてみる"}
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {lesson.flatWords.map((w, i) => {
                            const active = activeFlatWordIdx === i;
                            return (
                                <span
                                    key={i}
                                    className={`px-2.5 py-1 rounded-lg border text-sm font-bold transition-all ${
                                        active
                                            ? "bg-rose-500/30 border-rose-400 text-white scale-105"
                                            : "bg-gray-800 border-gray-700 text-gray-300"
                                    }`}
                                >
                                    {w}
                                </span>
                            );
                        })}
                    </div>
                </div>

                {/* Comparison 2: Native Stress-Timed Beat */}
                <div className="bg-gray-900/90 rounded-2xl p-4 border-2 border-amber-500/50 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-emerald-300">
                            ◎ 英語の強弱ビート（下の「強弱くっきり強調」で差を聞き比べよう！）
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => speakEnglishWithRate(lesson.sentenceEn, 1.0)}
                                className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full bg-brand-blue hover:bg-blue-500 text-white transition"
                            >
                                <Volume2 size={13} />
                                自然 (1.0x)
                            </button>
                            <button
                                type="button"
                                onClick={() => speakEnglishWithRate(lesson.sentenceEn, 0.78)}
                                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-full bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-600 transition"
                            >
                                0.8x
                            </button>
                        </div>
                    </div>

                    <div className="text-[11px] text-amber-200/90 bg-amber-950/35 border border-amber-500/30 rounded-xl px-3 py-2">
                        💡 <strong>強弱くっきり強調</strong>ボタンを押すと、ネイティブAI音声（1息の自然な発音）のまま、機能語だけ音量をスッと落とし、内容語をクッキリ持ち上げ＋手拍子同期で再生します！
                    </div>

                    <RhythmSentence
                        tokens={lesson.rhythmTokens}
                        fullText={lesson.sentenceEn}
                        rate={1.0}
                        enableBeatPractice
                    />

                    <div className="text-xs text-gray-400 pt-1 border-t border-gray-800">
                        日本語の意味：<span className="text-gray-200 font-bold">{lesson.sentenceJa}</span>
                    </div>
                </div>

                {/* Keywords-only meaning proof */}
                <div className="bg-indigo-950/40 border border-indigo-400/35 rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                        <Sparkles size={14} />
                        強い単語（内容語）だけ拾っても、意味がちゃんと通じる！
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {lesson.keywordsOnly.map((kw, idx) => (
                            <div
                                key={idx}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 border border-indigo-400/40"
                            >
                                <span className="font-black text-sm text-brand-yellow">
                                    {kw.en}
                                </span>
                                <span className="text-xs text-gray-300">({kw.ja})</span>
                            </div>
                        ))}
                    </div>
                    <p className="text-xs text-gray-200 leading-relaxed flex items-start gap-1.5 pt-1">
                        <Lightbulb size={15} className="text-brand-yellow shrink-0 mt-0.5" />
                        <span>{lesson.takeawayJa}</span>
                    </p>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {!isCompleted ? (
                        <button
                            onClick={handleMarkDone}
                            className="btn-primary flex-1 py-3 text-sm sm:text-base flex items-center justify-center gap-2"
                        >
                            <CheckCircle2 size={18} />
                            {activeIdx + 1 < LISTENING_EXAMPLE_LESSONS.length
                                ? "なるほど！次の例題へ進む"
                                : `例題${LISTENING_EXAMPLE_LESSONS.length}つクリア！リスニング練習へ`}
                        </button>
                    ) : (
                        <button
                            onClick={() => {
                                if (activeIdx + 1 < LISTENING_EXAMPLE_LESSONS.length) {
                                    setActiveIdx((i) => i + 1);
                                } else {
                                    onStartPractice();
                                }
                            }}
                            className="btn-secondary flex-1 py-3 text-sm sm:text-base flex items-center justify-center gap-2"
                        >
                            <span>
                                {activeIdx + 1 < LISTENING_EXAMPLE_LESSONS.length
                                    ? "次の例題を見る"
                                    : "実践リスニングテストに挑戦する"}
                            </span>
                            <ArrowRight size={18} />
                        </button>
                    )}

                    {allCompleted && activeIdx + 1 < LISTENING_EXAMPLE_LESSONS.length && (
                        <button
                            onClick={onStartPractice}
                            className="px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                        >
                            すぐ練習へ →
                        </button>
                    )}
                </div>
            </motion.div>
        </section>
    );
}
