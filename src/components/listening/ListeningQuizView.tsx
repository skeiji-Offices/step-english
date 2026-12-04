"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Volume2,
    Ear,
    CheckCircle2,
    XCircle,
    ArrowRight,
    Trophy,
    RotateCcw,
    Image as ImageIcon,
    Sparkles,
    Zap,
} from "lucide-react";
import { ALL_SCENE_WORDS, getSceneById, SceneWord } from "@/data/sceneSets";
import RhythmSentence, {
    speakEnglishWithRate,
} from "@/components/scene/RhythmSentence";
import { speakExaggeratedRhythm } from "@/lib/rhythmSpeech";

export type ListeningQuizMode = "keyword_catch" | "meaning_catch";

interface ListeningQuizViewProps {
    mode: ListeningQuizMode;
    words: SceneWord[];
    title: string;
    subtitle: string;
    initialRate: 0.85 | 1.0 | 1.15;
    onFinish: (score: number, total: number) => void;
    onBack: () => void;
    onRevenge: (missed: SceneWord[]) => void;
}

interface ListeningQuestion {
    word: SceneWord;
    choices: string[];
}

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildListeningQuestions(
    words: SceneWord[],
    mode: ListeningQuizMode
): ListeningQuestion[] {
    return shuffle(words).map((word) => {
        const sameSec = ALL_SCENE_WORDS.filter(
            (w) =>
                w.id !== word.id &&
                w.word.toLowerCase() !== word.word.toLowerCase() &&
                w.sentenceJa !== word.sentenceJa &&
                w.sectionId === word.sectionId
        );
        const base = sameSec.length >= 3 ? sameSec : ALL_SCENE_WORDS.filter((w) => w.id !== word.id);
        const pool = shuffle(base).slice(0, 3);
        if (mode === "keyword_catch") {
            return {
                word,
                choices: shuffle([word.word, ...pool.map((p) => p.word)]),
            };
        }
        return {
            word,
            choices: shuffle([word.sentenceJa, ...pool.map((p) => p.sentenceJa)]),
        };
    });
}

export default function ListeningQuizView({
    mode,
    words,
    title,
    subtitle,
    initialRate,
    onFinish,
    onBack,
    onRevenge,
}: ListeningQuizViewProps) {
    const [questions] = useState<ListeningQuestion[]>(() =>
        buildListeningQuestions(words, mode)
    );
    const [idx, setIdx] = useState(0);
    const [rate, setRate] = useState<0.85 | 1.0 | 1.15>(initialRate);
    const [showImageHint, setShowImageHint] = useState(false);
    const [feedback, setFeedback] = useState<{
        isCorrect: boolean;
        picked: string;
        correct: string;
    } | null>(null);
    const [score, setScore] = useState(0);
    const [missed, setMissed] = useState<SceneWord[]>([]);
    const [completed, setCompleted] = useState(false);

    const currentQ = questions[idx];
    const currentScene = useMemo(
        () => (currentQ ? getSceneById(currentQ.word.sceneId) : undefined),
        [currentQ]
    );

    useEffect(() => {
        if (!currentQ || feedback || completed) return;
        const timer = window.setTimeout(() => {
            speakEnglishWithRate(currentQ.word.sentenceEn, rate);
        }, 220);
        return () => window.clearTimeout(timer);
    }, [idx, currentQ, feedback, completed, rate]);

    const handleSelect = (choice: string) => {
        if (!currentQ || feedback) return;
        const correct =
            mode === "keyword_catch"
                ? currentQ.word.word
                : currentQ.word.sentenceJa;
        const isCorrect = choice === correct;

        if (isCorrect) {
            setScore((s) => s + 1);
        } else {
            setMissed((prev) => [...prev, currentQ.word]);
        }

        setFeedback({ isCorrect, picked: choice, correct });
    };

    const handleNext = () => {
        setFeedback(null);
        setShowImageHint(false);
        if (idx + 1 < questions.length) {
            setIdx((i) => i + 1);
        } else {
            setCompleted(true);
            onFinish(score, questions.length);
        }
    };

    if (completed) {
        const pct = Math.round((score / Math.max(1, questions.length)) * 100);
        return (
            <div className="min-h-screen bg-gray-900 text-gray-100 p-4 pb-16">
                <div className="max-w-xl mx-auto space-y-6 pt-4">
                    <motion.div
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-gray-800 rounded-3xl border border-gray-700 p-6 text-center space-y-4 shadow-2xl"
                    >
                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                            <Trophy className="w-9 h-9 text-brand-yellow" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                                LISTENING TRAINING COMPLETE
                            </p>
                            <h1 className="text-2xl font-black text-white mt-1">
                                {pct >= 90
                                    ? "すごい！英語のビートをしっかりキャッチできたね！"
                                    : pct >= 70
                                    ? "いい耳になってきた！強い単語が聞こえてきてるよ"
                                    : "ナイスチャレンジ！聞き取れなかった文を手拍子音読してみよう"}
                            </h1>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <div className="bg-gray-900/70 rounded-2xl p-4 border border-gray-700">
                                <div className="text-xs text-gray-400">正解数</div>
                                <div className="text-3xl font-black text-emerald-400 mt-1">
                                    {score}
                                    <span className="text-base text-gray-400 font-normal">
                                        {" "}
                                        / {questions.length}
                                    </span>
                                </div>
                            </div>
                            <div className="bg-gray-900/70 rounded-2xl p-4 border border-gray-700">
                                <div className="text-xs text-gray-400">キャッチ率</div>
                                <div className="text-3xl font-black text-brand-blue mt-1">
                                    {pct}%
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    <div className="space-y-3">
                        {missed.length > 0 && (
                            <button
                                onClick={() => onRevenge(missed)}
                                className="w-full py-3.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg transition"
                            >
                                <RotateCcw size={18} />
                                聞き逃した {missed.length} 問だけリベンジする
                            </button>
                        )}
                        <button
                            onClick={onBack}
                            className="btn-primary w-full py-3.5"
                        >
                            リスニング道場トップへ戻る
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!currentQ) return null;
    const progressPct = Math.round(((idx + 1) / questions.length) * 100);

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100 p-4 pb-16">
            <div className="max-w-xl mx-auto space-y-5">
                {/* Header */}
                <header className="flex items-center justify-between gap-3">
                    <button
                        onClick={onBack}
                        className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-full border border-gray-700 text-xs font-bold"
                    >
                        終了
                    </button>
                    <div className="text-center flex-1">
                        <div className="text-sm font-black text-white">{title}</div>
                        <div className="text-[11px] text-gray-400">{subtitle}</div>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                        {idx + 1} / {questions.length}
                    </span>
                </header>

                {/* Progress Bar */}
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>

                {/* Audio Player Card */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={`${idx}-${currentQ.word.id}`}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        className="bg-gray-800 rounded-3xl border border-gray-700 p-6 space-y-5 shadow-xl"
                    >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                                <Ear size={15} />
                                {mode === "keyword_catch"
                                    ? "基礎：強く聞こえた内容語（★）を選ぼう"
                                    : "実践：文字なしで聞いて「意味」をキャッチ！"}
                            </span>
                            <div className="flex gap-1">
                                {([0.85, 1.0, 1.15] as const).map((r) => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => {
                                            setRate(r);
                                            speakEnglishWithRate(currentQ.word.sentenceEn, r);
                                        }}
                                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border transition ${
                                            rate === r
                                                ? "bg-brand-blue/25 border-brand-blue text-blue-200"
                                                : "bg-gray-900 border-gray-700 text-gray-400"
                                        }`}
                                    >
                                        {r}x
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Big Listen Button */}
                        <div className="bg-gray-900/75 rounded-2xl border border-emerald-500/30 p-5 space-y-4">
                            <div className="flex items-center justify-center gap-2.5 flex-wrap">
                                <button
                                    type="button"
                                    onClick={() =>
                                        speakEnglishWithRate(currentQ.word.sentenceEn, rate)
                                    }
                                    className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm sm:text-base shadow-lg transition active:scale-95"
                                >
                                    <Volume2 size={20} />
                                    自然音声（{rate}x）
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        speakExaggeratedRhythm(currentQ.word.rhythmTokens, rate, {
                                            fullText: currentQ.word.sentenceEn,
                                            withBeat: true,
                                        })
                                    }
                                    className="flex items-center gap-1.5 px-4 py-3.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-black transition active:scale-95"
                                >
                                    <Zap size={16} />
                                    強弱くっきり強調
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        speakEnglishWithRate(currentQ.word.sentenceEn, 0.75)
                                    }
                                    className="px-3.5 py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-600 text-xs font-bold transition"
                                >
                                    超ゆっくり
                                </button>
                            </div>

                            {mode === "keyword_catch" ? (
                                <div className="pt-3 border-t border-gray-800 space-y-2">
                                    <div className="text-[11px] text-gray-400">
                                        小さい文字（機能語）は聞き流してOK！<span className="text-brand-yellow font-bold">「★ _____」の強いビート</span>を聞き取ろう：
                                    </div>
                                    <RhythmSentence
                                        tokens={currentQ.word.rhythmTokens}
                                        hideTarget={!feedback}
                                        showStressSyllables={!!feedback}
                                        compact
                                    />
                                </div>
                            ) : (
                                <div className="pt-2 border-t border-gray-800 flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-[11px] text-gray-400">
                                        全単語を追わず、強く響いたキーワードから場面をイメージしよう！
                                    </span>
                                    {currentScene && !showImageHint && !feedback && (
                                        <button
                                            type="button"
                                            onClick={() => setShowImageHint(true)}
                                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700"
                                        >
                                            <ImageIcon size={12} />
                                            場面イラストをヒントで見る
                                        </button>
                                    )}
                                </div>
                            )}

                            {(showImageHint || feedback) && currentScene && mode === "meaning_catch" && (
                                <div className="rounded-xl overflow-hidden border border-gray-700 aspect-video max-h-44 mx-auto bg-gray-950">
                                    <img
                                        src={currentScene.imagePath}
                                        alt={currentScene.titleJa}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Choices */}
                        <div
                            className={
                                mode === "keyword_catch"
                                    ? "grid grid-cols-2 gap-3"
                                    : "grid grid-cols-1 gap-2.5"
                            }
                        >
                            {currentQ.choices.map((choice) => {
                                const correctVal =
                                    mode === "keyword_catch"
                                        ? currentQ.word.word
                                        : currentQ.word.sentenceJa;
                                const isPicked = feedback?.picked === choice;
                                const isAnswer = choice === correctVal;

                                let btnStyle =
                                    "bg-gray-700 hover:bg-gray-600 text-white border-gray-600";
                                if (feedback) {
                                    if (isAnswer) {
                                        btnStyle =
                                            "bg-emerald-600/30 border-emerald-400 text-emerald-200";
                                    } else if (isPicked && !isAnswer) {
                                        btnStyle =
                                            "bg-rose-600/30 border-rose-400 text-rose-200";
                                    } else {
                                        btnStyle =
                                            "bg-gray-800 border-gray-700 text-gray-500";
                                    }
                                }

                                return (
                                    <button
                                        key={choice}
                                        disabled={!!feedback}
                                        onClick={() => handleSelect(choice)}
                                        className={`rounded-2xl border-2 font-bold transition ${
                                            mode === "keyword_catch"
                                                ? "p-4 text-lg font-black"
                                                : "p-3.5 text-sm sm:text-base text-left"
                                        } ${btnStyle}`}
                                    >
                                        {choice}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Detailed Rhythm & Meaning Feedback */}
                        {feedback && (
                            <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`rounded-2xl p-4 border space-y-3 ${
                                    feedback.isCorrect
                                        ? "bg-emerald-950/50 border-emerald-500/50"
                                        : "bg-rose-950/50 border-rose-500/50"
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 font-black text-base sm:text-lg">
                                        {feedback.isCorrect ? (
                                            <>
                                                <CheckCircle2 className="text-emerald-400 shrink-0" />
                                                <span className="text-emerald-300">ナイスキャッチ！</span>
                                            </>
                                        ) : (
                                            <>
                                                <XCircle className="text-rose-400 shrink-0" />
                                                <span className="text-rose-300">
                                                    ここが強ビートだったよ！
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <span className="text-xs font-mono text-amber-300 bg-gray-900/70 px-2.5 py-1 rounded-full shrink-0">
                                        {currentQ.word.word} = {currentQ.word.meaning}
                                    </span>
                                </div>

                                <div className="bg-gray-900/70 p-3.5 rounded-xl space-y-2">
                                    <RhythmSentence
                                        tokens={currentQ.word.rhythmTokens}
                                        fullText={currentQ.word.sentenceEn}
                                        rate={1.0}
                                        enableBeatPractice
                                        compact
                                    />
                                    <div className="text-xs text-gray-300">
                                        意味：<span className="font-bold text-white">{currentQ.word.sentenceJa}</span>
                                    </div>
                                </div>

                                <div className="text-xs text-amber-200 flex items-start gap-1.5">
                                    <Sparkles size={14} className="shrink-0 mt-0.5 text-amber-400" />
                                    <span>{currentQ.word.rhythmTipJa}</span>
                                </div>

                                <button
                                    onClick={handleNext}
                                    className="btn-secondary w-full py-3 flex items-center justify-center gap-2"
                                >
                                    <span>
                                        {idx + 1 < questions.length
                                            ? "次の音声へ"
                                            : "結果を見る"}
                                    </span>
                                    <ArrowRight size={18} />
                                </button>
                            </motion.div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
