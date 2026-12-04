"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
    Volume2,
    Eye,
    Sparkles,
    ArrowRight,
    CheckCircle2,
    HelpCircle,
    Lightbulb,
    AudioLines,
    Ear,
} from "lucide-react";
import { SceneSet } from "@/data/sceneSets";
import { MetacogRating } from "@/lib/sceneProgress";
import RhythmSentence, { speakEnglishWithRate } from "./RhythmSentence";

interface SceneInputViewProps {
    scene: SceneSet;
    onBack: () => void;
    onRateWord: (wordId: string, rating: MetacogRating) => void;
    onStartSceneQuiz: () => void;
}

export function speakEnglish(text: string, rate: number = 0.95) {
    speakEnglishWithRate(text, rate);
}

function highlightStory(story: string, words: string[]) {
    const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const regex = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");
    const parts = story.split(regex);
    const lowerSet = new Set(words.map((w) => w.toLowerCase()));

    return parts.map((part, idx) =>
        lowerSet.has(part.toLowerCase()) ? (
            <span
                key={idx}
                className="text-brand-yellow font-black underline decoration-brand-orange/70 underline-offset-4 px-0.5"
            >
                {part}
            </span>
        ) : (
            <span key={idx}>{part}</span>
        )
    );
}

export default function SceneInputView({
    scene,
    onBack,
    onRateWord,
    onStartSceneQuiz,
}: SceneInputViewProps) {
    const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
    const [ratings, setRatings] = useState<Record<string, MetacogRating>>({});
    const [showStoryJa, setShowStoryJa] = useState(false);
    const [rhythmMode, setRhythmMode] = useState(true);
    const [speechRate, setSpeechRate] = useState<0.8 | 1.0 | 1.15>(1.0);

    const revealedCount = Object.keys(revealedIds).length;
    const allRevealed = revealedCount === scene.words.length;

    const handleReveal = (wordId: string, word: string) => {
        setRevealedIds((prev) => ({ ...prev, [wordId]: true }));
        speakEnglish(word, speechRate);
    };

    const handleRate = (wordId: string, rating: MetacogRating) => {
        setRatings((prev) => ({ ...prev, [wordId]: rating }));
        onRateWord(wordId, rating);
    };

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100 p-4 pb-28">
            <div className="max-w-2xl mx-auto space-y-6">
                {/* Header */}
                <header className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                        onClick={onBack}
                        className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-4 py-2 rounded-full border border-gray-700 text-sm font-bold transition"
                    >
                        ← コース一覧
                    </button>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-brand-orange/20 text-brand-orange border border-brand-orange/40">
                        STEP 1：シーン＆ビート学習（{revealedCount}/{scene.words.length}）
                    </span>
                </header>

                {/* Rhythm & Speed Toolbar */}
                <div className="bg-gray-800/90 border border-gray-700 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                        onClick={() => setRhythmMode((v) => !v)}
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition ${
                            rhythmMode
                                ? "bg-amber-500/20 text-amber-300 border-amber-400/50"
                                : "bg-gray-900 text-gray-400 border-gray-700"
                        }`}
                    >
                        <AudioLines size={15} />
                        強弱ビート表示：{rhythmMode ? "ON" : "OFF"}
                    </button>

                    <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-gray-400 font-bold mr-1">音声速度:</span>
                        {(
                            [
                                { val: 0.8, label: "0.8x ゆっくり" },
                                { val: 1.0, label: "1.0x 標準" },
                                { val: 1.15, label: "1.15x 速め" },
                            ] as const
                        ).map((s) => (
                            <button
                                key={s.val}
                                onClick={() => setSpeechRate(s.val)}
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                                    speechRate === s.val
                                        ? "bg-brand-blue/25 border-brand-blue text-blue-200"
                                        : "bg-gray-900 border-gray-700 text-gray-400 hover:text-gray-200"
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Scene Illustration Card */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gray-800 rounded-3xl overflow-hidden border border-gray-700 shadow-2xl"
                >
                    <div className="relative aspect-video w-full bg-gray-950">
                        <img
                            src={scene.imagePath}
                            alt={scene.titleJa}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3 flex gap-2">
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-gray-900/80 text-white backdrop-blur">
                                {scene.levelLabel}
                            </span>
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-brand-blue/85 text-white backdrop-blur">
                                {scene.titleEn}
                            </span>
                        </div>
                    </div>

                    <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                            <h1 className="text-xl font-black text-white">
                                {scene.titleJa}
                            </h1>
                            <button
                                onClick={() => speakEnglish(scene.storyEn, speechRate)}
                                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-brand-blue/20 text-brand-blue hover:bg-brand-blue/30 border border-brand-blue/40 transition"
                            >
                                <Volume2 size={15} />
                                ストーリーを聞く ({speechRate}x)
                            </button>
                        </div>

                        <div className="bg-gray-900/60 p-4 rounded-2xl border border-gray-700/70 space-y-3">
                            {rhythmMode ? (
                                <>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-400 pb-1 border-b border-gray-800">
                                        <span className="inline-flex items-center gap-1 text-gray-200 font-bold">
                                            <span className="w-2 h-2 rounded-full bg-brand-yellow inline-block" />
                                            大きい文字＝内容語（強く・長く）
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <span className="text-gray-500">·</span>
                                            小さい文字＝機能語（弱く・短く）
                                        </span>
                                    </div>
                                    <RhythmSentence
                                        tokens={scene.storyTokens}
                                        fullText={scene.storyEn}
                                        rate={speechRate}
                                        enableBeatPractice
                                    />
                                </>
                            ) : (
                                <p className="text-sm sm:text-base leading-relaxed text-gray-200">
                                    {highlightStory(
                                        scene.storyEn,
                                        scene.words.map((w) => w.word)
                                    )}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <button
                                onClick={() => setShowStoryJa((v) => !v)}
                                className="text-xs text-gray-400 hover:text-gray-200 underline"
                            >
                                {showStoryJa ? "日本語訳を隠す" : "日本語訳を見る"}
                            </button>
                            <span className="text-[11px] text-gray-400 flex items-center gap-1">
                                <Lightbulb size={13} className="text-brand-yellow" />
                                強いビート（内容語）だけ手拍子しながら聞いてみよう！
                            </span>
                        </div>

                        {showStoryJa && (
                            <p className="text-xs sm:text-sm text-gray-300 bg-gray-900/40 p-3 rounded-xl border border-gray-700/50">
                                {scene.storyJa}
                            </p>
                        )}
                    </div>
                </motion.div>

                {/* Active Recall Word Cards */}
                <section className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <h2 className="text-sm font-bold text-gray-300 flex items-center gap-2">
                            <Sparkles size={16} className="text-brand-orange" />
                            頭の中で思い浮かべてからタップ（能動的インプット）
                        </h2>
                        {!allRevealed && (
                            <button
                                onClick={() => {
                                    const all: Record<string, boolean> = {};
                                    scene.words.forEach((w) => (all[w.id] = true));
                                    setRevealedIds(all);
                                }}
                                className="text-xs text-gray-400 hover:text-gray-200 underline"
                            >
                                すべて開く
                            </button>
                        )}
                    </div>

                    {scene.words.map((item, idx) => {
                        const isRevealed = !!revealedIds[item.id];
                        const rating = ratings[item.id];

                        return (
                            <motion.div
                                key={item.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.04 }}
                                className={`rounded-2xl border p-4 transition-all ${
                                    isRevealed
                                        ? "bg-gray-800 border-gray-600"
                                        : "bg-gray-800/70 border-gray-700 hover:border-brand-orange/60"
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="space-y-1 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-700 text-gray-300">
                                                #{idx + 1} {item.partOfSpeech}
                                            </span>
                                            <span className="text-lg font-black text-white">
                                                {item.meaning}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-400">
                                            絵のヒント：{item.visualHintJa}
                                        </p>
                                    </div>

                                    {!isRevealed ? (
                                        <button
                                            onClick={() => handleReveal(item.id, item.word)}
                                            className="shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-orange/20 hover:bg-brand-orange/35 text-brand-orange border border-brand-orange/50 font-bold text-sm transition"
                                        >
                                            <Eye size={16} />
                                            英語を見る
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => speakEnglish(item.word, speechRate)}
                                            className="shrink-0 flex flex-col items-end px-4 py-2 rounded-xl bg-gray-900 border border-brand-blue/50 text-white hover:bg-gray-700 transition"
                                        >
                                            <span className="flex items-center gap-2">
                                                <span className="text-xl font-black tracking-wide text-brand-blue">
                                                    {item.word}
                                                </span>
                                                <Volume2 size={18} className="text-gray-300" />
                                            </span>
                                            <span className="text-[11px] font-mono text-amber-300">
                                                {item.stressGuide}
                                            </span>
                                        </button>
                                    )}
                                </div>

                                {isRevealed && (
                                    <div className="mt-3 pt-3 border-t border-gray-700/80 space-y-3">
                                        <div className="bg-gray-900/60 px-3.5 py-3 rounded-xl space-y-2">
                                            {rhythmMode ? (
                                                <RhythmSentence
                                                    tokens={item.rhythmTokens}
                                                    fullText={item.sentenceEn}
                                                    rate={speechRate}
                                                    enableBeatPractice
                                                    compact
                                                />
                                            ) : (
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-sm font-medium text-gray-100">
                                                        {item.sentenceEn}
                                                    </p>
                                                    <button
                                                        onClick={() =>
                                                            speakEnglish(item.sentenceEn, speechRate)
                                                        }
                                                        className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700 transition"
                                                        title="例文を聞く"
                                                    >
                                                        <Volume2 size={16} />
                                                    </button>
                                                </div>
                                            )}
                                            <p className="text-xs text-gray-400">
                                                {item.sentenceJa}
                                            </p>
                                        </div>

                                        {/* Native Rhythm / Linking Tip */}
                                        <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
                                            <Ear size={15} className="shrink-0 mt-0.5 text-amber-400" />
                                            <span>{item.rhythmTipJa}</span>
                                        </div>

                                        {/* Metacognition Self-Check */}
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <span className="text-[11px] text-gray-400 font-bold">
                                                今の自信度は？（メタ認知チェック）
                                            </span>
                                            <div className="flex gap-2">
                                                {(
                                                    [
                                                        {
                                                            key: "known",
                                                            label: "知ってた",
                                                            active: "bg-emerald-600 text-white border-emerald-400",
                                                            icon: CheckCircle2,
                                                        },
                                                        {
                                                            key: "unsure",
                                                            label: "あやしい",
                                                            active: "bg-amber-600 text-white border-amber-400",
                                                            icon: HelpCircle,
                                                        },
                                                        {
                                                            key: "new",
                                                            label: "初めて",
                                                            active: "bg-rose-600 text-white border-rose-400",
                                                            icon: Sparkles,
                                                        },
                                                    ] as const
                                                ).map((opt) => {
                                                    const Icon = opt.icon;
                                                    const selected = rating === opt.key;
                                                    return (
                                                        <button
                                                            key={opt.key}
                                                            onClick={() => handleRate(item.id, opt.key)}
                                                            className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg border transition ${
                                                                selected
                                                                    ? opt.active
                                                                    : "bg-gray-900 text-gray-400 border-gray-700 hover:text-gray-200"
                                                            }`}
                                                        >
                                                            <Icon size={13} />
                                                            {opt.label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </section>
            </div>

            {/* Sticky Bottom Action */}
            <div className="fixed bottom-0 left-0 right-0 bg-gray-900/95 backdrop-blur border-t border-gray-800 p-4">
                <div className="max-w-2xl mx-auto">
                    <button
                        onClick={onStartSceneQuiz}
                        className="btn-primary w-full text-lg py-3.5 flex items-center justify-center gap-2"
                    >
                        <span>
                            {allRevealed
                                ? "記憶＆聞き取りチェック！直後リトリーバルへ"
                                : "直後リトリーバル練習（テスト）へ進む"}
                        </span>
                        <ArrowRight size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
}
