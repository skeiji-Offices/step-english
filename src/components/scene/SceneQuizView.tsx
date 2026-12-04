"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    CheckCircle2,
    XCircle,
    Volume2,
    Image as ImageIcon,
    RotateCcw,
    Trophy,
    ArrowRight,
    Brain,
    CalendarClock,
    Ear,
} from "lucide-react";
import { ALL_SCENE_WORDS, getSceneById, SceneWord } from "@/data/sceneSets";
import { SceneProgressStore } from "@/lib/sceneProgress";
import RhythmSentence, { speakEnglishWithRate } from "./RhythmSentence";

export type QuizQuestionType =
    | "beat_listening"
    | "cloze_choice"
    | "meaning_choice"
    | "spelling";

export type QuizQuestionStyle =
    | "mixed"
    | "beat_listening"
    | "choice_only"
    | "spelling_focus";

export interface GeneratedQuestion {
    word: SceneWord;
    type: QuizQuestionType;
    choices?: string[];
    isRetry?: boolean;
}

interface SceneQuizViewProps {
    title: string;
    subtitle: string;
    words: SceneWord[];
    mode: "scene_retrieval" | "summary_test";
    questionStyle: QuizQuestionStyle;
    progress: SceneProgressStore;
    onRecordResult: (
        wordId: string,
        sceneId: string,
        isCorrect: boolean,
        usedHint: boolean
    ) => void;
    onFinish: (score: number, total: number, missedWords: SceneWord[]) => void;
    onBack: () => void;
    onStartSummary?: () => void;
    onStartRevenge?: (missedWords: SceneWord[]) => void;
}

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildSpellingGuide(word: string): string {
    if (word.length <= 2) return "_ ".repeat(word.length).trim();
    const middle = Array(word.length - 2).fill("_").join(" ");
    return `${word[0]} ${middle} ${word[word.length - 1]}`;
}

function pickDistractors(word: SceneWord, count: number): SceneWord[] {
    const sameSec = ALL_SCENE_WORDS.filter(
        (w) =>
            w.id !== word.id &&
            w.word.toLowerCase() !== word.word.toLowerCase() &&
            w.meaning !== word.meaning &&
            w.sectionId === word.sectionId
    );
    const pool = sameSec.length >= count ? sameSec : ALL_SCENE_WORDS.filter((w) => w.id !== word.id);
    return shuffle(pool).slice(0, count);
}

function buildQuestion(
    word: SceneWord,
    type: QuizQuestionType,
    isRetry = false
): GeneratedQuestion {
    if (type === "cloze_choice" || type === "beat_listening") {
        const distractors = pickDistractors(word, 3).map((w) => w.word);
        return {
            word,
            type,
            choices: shuffle([word.word, ...distractors]),
            isRetry,
        };
    }

    if (type === "meaning_choice") {
        const distractors = pickDistractors(word, 3).map((w) => w.meaning);
        return {
            word,
            type,
            choices: shuffle([word.meaning, ...distractors]),
            isRetry,
        };
    }

    return { word, type: "spelling", isRetry };
}

function createInitialQueue(
    words: SceneWord[],
    mode: "scene_retrieval" | "summary_test",
    style: QuizQuestionStyle
): GeneratedQuestion[] {
    const shuffled = shuffle(words);
    return shuffled.map((word, idx) => {
        if (style === "beat_listening") {
            return buildQuestion(word, "beat_listening");
        }
        if (style === "choice_only") {
            return buildQuestion(
                word,
                idx % 2 === 0 ? "cloze_choice" : "meaning_choice"
            );
        }
        if (style === "spelling_focus") {
            return buildQuestion(
                word,
                idx % 3 === 0 ? "beat_listening" : "spelling"
            );
        }
        // Mixed retrieval: combine beat listening, context cloze, meaning, and spelling
        if (mode === "scene_retrieval") {
            const types: QuizQuestionType[] = [
                "beat_listening",
                "cloze_choice",
                "spelling",
                "beat_listening",
                "meaning_choice",
            ];
            return buildQuestion(word, types[idx % types.length]);
        } else {
            const types: QuizQuestionType[] = [
                "beat_listening",
                "cloze_choice",
                "meaning_choice",
                "spelling",
            ];
            return buildQuestion(word, types[idx % types.length]);
        }
    });
}

export default function SceneQuizView({
    title,
    subtitle,
    words,
    mode,
    questionStyle,
    progress,
    onRecordResult,
    onFinish,
    onBack,
    onStartSummary,
    onStartRevenge,
}: SceneQuizViewProps) {
    const [queue, setQueue] = useState<GeneratedQuestion[]>(() =>
        createInitialQueue(words, mode, questionStyle)
    );
    const [currentIdx, setCurrentIdx] = useState(0);
    const [inputVal, setInputVal] = useState("");
    const [showSceneHint, setShowSceneHint] = useState(mode === "scene_retrieval");
    const [usedHintForCurrent, setUsedHintForCurrent] = useState(false);
    const [feedback, setFeedback] = useState<{
        isCorrect: boolean;
        selectedAnswer: string;
        correctAnswer: string;
    } | null>(null);

    const [firstTryScore, setFirstTryScore] = useState(0);
    const [missedMap, setMissedMap] = useState<Record<string, SceneWord>>({});
    const [completed, setCompleted] = useState(false);

    const inputRef = useRef<HTMLInputElement>(null);

    const currentQ = queue[currentIdx];
    const currentScene = useMemo(
        () => (currentQ ? getSceneById(currentQ.word.sceneId) : undefined),
        [currentQ]
    );

    // Focus input on spelling questions
    useEffect(() => {
        if (currentQ?.type === "spelling" && !feedback) {
            setTimeout(() => inputRef.current?.focus(), 80);
        }
    }, [currentIdx, currentQ?.type, feedback]);

    // Auto-play natural-speed audio when a Beat Listening question appears
    useEffect(() => {
        if (currentQ?.type === "beat_listening" && !feedback && !completed) {
            const timer = window.setTimeout(() => {
                speakEnglishWithRate(currentQ.word.sentenceEn, 1.0);
            }, 220);
            return () => window.clearTimeout(timer);
        }
    }, [currentIdx, currentQ, feedback, completed]);

    const handleSubmit = (answer: string) => {
        if (!currentQ || feedback) return;

        const expected =
            currentQ.type === "meaning_choice"
                ? currentQ.word.meaning
                : currentQ.word.word;

        const isCorrect =
            answer.trim().toLowerCase() === expected.trim().toLowerCase();

        const hintUsed = mode === "summary_test" && usedHintForCurrent;

        if (!currentQ.isRetry) {
            onRecordResult(
                currentQ.word.id,
                currentQ.word.sceneId,
                isCorrect,
                hintUsed
            );
            if (isCorrect) {
                setFirstTryScore((s) => s + 1);
            } else {
                setMissedMap((prev) => ({
                    ...prev,
                    [currentQ.word.id]: currentQ.word,
                }));
                if (mode === "scene_retrieval") {
                    setQueue((prev) => [
                        ...prev,
                        buildQuestion(
                            currentQ.word,
                            currentQ.type === "beat_listening"
                                ? "beat_listening"
                                : "cloze_choice",
                            true
                        ),
                    ]);
                }
            }
        }

        speakEnglishWithRate(currentQ.word.word, 0.95);
        setFeedback({
            isCorrect,
            selectedAnswer: answer,
            correctAnswer: expected,
        });
    };

    const handleNext = () => {
        setFeedback(null);
        setInputVal("");
        setUsedHintForCurrent(false);
        setShowSceneHint(mode === "scene_retrieval");

        if (currentIdx + 1 < queue.length) {
            setCurrentIdx((i) => i + 1);
        } else {
            const missedList = Object.values(missedMap);
            setCompleted(true);
            onFinish(firstTryScore, words.length, missedList);
        }
    };

    if (completed) {
        const missedList = Object.values(missedMap);
        const accuracy = Math.round(
            (firstTryScore / Math.max(1, words.length)) * 100
        );

        return (
            <div className="min-h-screen bg-gray-900 text-gray-100 p-4 pb-16">
                <div className="max-w-xl mx-auto space-y-6 pt-4">
                    <motion.div
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-gray-800 rounded-3xl border border-gray-700 p-6 text-center space-y-4 shadow-2xl"
                    >
                        <div className="w-16 h-16 mx-auto rounded-full bg-brand-orange/20 border border-brand-orange/40 flex items-center justify-center">
                            <Trophy className="w-9 h-9 text-brand-yellow" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-brand-blue uppercase tracking-wider">
                                {mode === "summary_test"
                                    ? "SUMMARY TEST COMPLETE"
                                    : "SCENE RETRIEVAL COMPLETE"}
                            </p>
                            <h1 className="text-2xl font-black text-white mt-1">
                                {accuracy >= 90
                                    ? "すごい！バッチリ思い出せたね！"
                                    : accuracy >= 70
                                    ? "いい調子！思い出す力＆聞く耳が伸びてるよ"
                                    : "間違いは記憶の接着剤！次はもっと覚えられるよ"}
                            </h1>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <div className="bg-gray-900/70 rounded-2xl p-4 border border-gray-700">
                                <div className="text-xs text-gray-400">初回正答数</div>
                                <div className="text-3xl font-black text-brand-orange mt-1">
                                    {firstTryScore}
                                    <span className="text-base text-gray-400 font-normal">
                                        {" "}
                                        / {words.length}
                                    </span>
                                </div>
                            </div>
                            <div className="bg-gray-900/70 rounded-2xl p-4 border border-gray-700">
                                <div className="text-xs text-gray-400">正答率</div>
                                <div className="text-3xl font-black text-brand-blue mt-1">
                                    {accuracy}%
                                </div>
                            </div>
                        </div>

                        <div className="bg-blue-950/40 border border-blue-500/30 rounded-2xl p-3 text-left text-xs text-blue-200 flex items-start gap-2">
                            <CalendarClock
                                size={16}
                                className="shrink-0 mt-0.5 text-blue-400"
                            />
                            <span>
                                結果をもとに各単語の<strong>インターバル復習日</strong>を自動更新しました。正解した単語は1日後→3日後→7日後と間隔を空けて再テストされます！
                            </span>
                        </div>
                    </motion.div>

                    {/* Word-by-word Memory Schedule */}
                    <div className="bg-gray-800 rounded-2xl border border-gray-700 p-5 space-y-3">
                        <h2 className="text-sm font-bold text-gray-300 flex items-center gap-2">
                            <Brain size={16} className="text-brand-orange" />
                            今回の単語と復習スケジュール
                        </h2>
                        <div className="space-y-2">
                            {words.map((w) => {
                                const missed = !!missedMap[w.id];
                                const mem = progress.words[w.id];
                                return (
                                    <div
                                        key={w.id}
                                        className="flex items-center justify-between bg-gray-900/60 px-3.5 py-2.5 rounded-xl border border-gray-700/60"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            {missed ? (
                                                <XCircle
                                                    size={18}
                                                    className="text-rose-400 shrink-0"
                                                />
                                            ) : (
                                                <CheckCircle2
                                                    size={18}
                                                    className="text-emerald-400 shrink-0"
                                                />
                                            )}
                                            <div>
                                                <div className="font-bold text-white text-sm">
                                                    {w.word}
                                                    <span className="text-amber-300 text-[11px] font-mono ml-2">
                                                        ({w.stressGuide})
                                                    </span>
                                                    <span className="text-gray-400 font-normal ml-2">
                                                        {w.meaning}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <span
                                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                                missed
                                                    ? "bg-rose-500/20 text-rose-300"
                                                    : "bg-emerald-500/20 text-emerald-300"
                                            }`}
                                        >
                                            {missed
                                                ? "すぐ再挑戦"
                                                : `次回：${mem?.intervalDays ?? 1}日後`}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Next Action Buttons */}
                    <div className="space-y-3">
                        {missedList.length > 0 && onStartRevenge && (
                            <button
                                onClick={() => onStartRevenge(missedList)}
                                className="w-full py-3.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg transition"
                            >
                                <RotateCcw size={18} />
                                間違えた {missedList.length} 単語だけ今すぐリベンジ！
                            </button>
                        )}
                        {mode === "scene_retrieval" && onStartSummary && (
                            <button
                                onClick={onStartSummary}
                                className="btn-primary w-full py-3.5 flex items-center justify-center gap-2"
                            >
                                <span>複数シーン横断「まとめテスト」へ挑戦</span>
                                <ArrowRight size={18} />
                            </button>
                        )}
                        <button
                            onClick={onBack}
                            className="w-full py-3 rounded-full bg-gray-800 hover:bg-gray-700 text-gray-200 font-bold border border-gray-700 transition"
                        >
                            コース一覧へ戻る
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!currentQ) return null;

    const progressPct = Math.round(((currentIdx + 1) / queue.length) * 100);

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
                    <span className="text-xs font-mono font-bold text-brand-orange">
                        {currentIdx + 1} / {queue.length}
                    </span>
                </header>

                {/* Progress Bar */}
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-brand-orange to-brand-yellow transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>

                {/* Retry Banner */}
                {currentQ.isRetry && (
                    <div className="bg-rose-900/40 border border-rose-500/50 text-rose-200 text-xs font-bold px-4 py-2 rounded-xl text-center">
                        リトライ問題！さっき間違えた単語を今度こそ思い出そう
                    </div>
                )}

                {/* Scene Visual Cue */}
                {currentScene && (
                    <div className="bg-gray-800 rounded-2xl border border-gray-700 overflow-hidden">
                        {showSceneHint ? (
                            <div className="relative aspect-video w-full bg-gray-950">
                                <img
                                    src={currentScene.imagePath}
                                    alt={currentScene.titleJa}
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-gray-900/80 text-[11px] font-bold text-gray-200 backdrop-blur">
                                    シーン：{currentScene.titleJa}
                                </div>
                            </div>
                        ) : (
                            <div className="p-4 flex items-center justify-between gap-3">
                                <div className="text-xs text-gray-400">
                                    画像なしで自力リトリーバル中！（思い出す負荷が高いほど定着します）
                                </div>
                                <button
                                    onClick={() => {
                                        setShowSceneHint(true);
                                        setUsedHintForCurrent(true);
                                    }}
                                    className="shrink-0 flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 transition"
                                >
                                    <ImageIcon size={14} />
                                    シーン画像をヒントで見る
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Question Card */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={`${currentIdx}-${currentQ.word.id}`}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        className="bg-gray-800 rounded-3xl border border-gray-700 p-6 space-y-5 shadow-xl"
                    >
                        {/* NEW: Beat Listening (内容語キャッチ) */}
                        {currentQ.type === "beat_listening" && (
                            <>
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                                        <Ear size={15} />
                                        ビート・リスニング（強く聞こえた内容語をキャッチ！）
                                    </div>
                                </div>

                                <div className="bg-gray-900/70 rounded-2xl border border-amber-500/30 p-4 space-y-4">
                                    <div className="flex items-center justify-center gap-2.5 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                speakEnglishWithRate(currentQ.word.sentenceEn, 1.0)
                                            }
                                            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-brand-blue hover:bg-blue-500 text-white font-black text-sm shadow-lg transition"
                                        >
                                            <Volume2 size={20} />
                                            ネイティブ速度で聞く (1.0x)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                speakEnglishWithRate(currentQ.word.sentenceEn, 0.78)
                                            }
                                            className="flex items-center gap-1.5 px-3.5 py-3 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-600 font-bold text-xs transition"
                                        >
                                            <Volume2 size={15} />
                                            ゆっくり (0.8x)
                                        </button>
                                    </div>

                                    <div className="pt-2 border-t border-gray-800 space-y-1.5">
                                        <div className="text-[11px] text-gray-400">
                                            小さい文字（機能語）は聞き流してOK！<span className="text-amber-300 font-bold">「★ _____」の強いビート</span>だけ聞き取ろう：
                                        </div>
                                        <RhythmSentence
                                            tokens={currentQ.word.rhythmTokens}
                                            hideTarget={!feedback}
                                            showStressSyllables={!!feedback}
                                            compact
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    {currentQ.choices?.map((choice) => {
                                        const isPicked = feedback?.selectedAnswer === choice;
                                        const isAnswer = choice === currentQ.word.word;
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
                                                onClick={() => handleSubmit(choice)}
                                                className={`p-4 rounded-2xl border-2 font-black text-lg transition ${btnStyle}`}
                                            >
                                                {choice}
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {currentQ.type === "cloze_choice" && (
                            <>
                                <div className="text-xs font-bold text-brand-blue">
                                    文脈穴埋め（シーンの英文を完成させよう）
                                </div>
                                <div className="text-xl sm:text-2xl font-black text-white leading-snug">
                                    {currentQ.word.clozeEn}
                                </div>
                                <div className="text-sm text-gray-300 bg-gray-900/60 px-3.5 py-2 rounded-xl">
                                    ヒント：{currentQ.word.sentenceJa}（
                                    <span className="text-brand-yellow font-bold">
                                        {currentQ.word.meaning}
                                    </span>
                                    ）
                                </div>
                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    {currentQ.choices?.map((choice) => {
                                        const isPicked = feedback?.selectedAnswer === choice;
                                        const isAnswer = choice === currentQ.word.word;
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
                                                onClick={() => handleSubmit(choice)}
                                                className={`p-4 rounded-2xl border-2 font-black text-lg transition ${btnStyle}`}
                                            >
                                                {choice}
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {currentQ.type === "meaning_choice" && (
                            <>
                                <div className="text-xs font-bold text-brand-orange">
                                    意味リトリーバル（英単語 → 日本語）
                                </div>
                                <div className="flex items-center justify-center gap-3 py-2">
                                    <span className="text-4xl font-black text-white tracking-wide">
                                        {currentQ.word.word}
                                    </span>
                                    <button
                                        onClick={() =>
                                            speakEnglishWithRate(currentQ.word.word, 0.95)
                                        }
                                        className="p-2.5 rounded-full bg-gray-700 hover:bg-gray-600 text-gray-200"
                                    >
                                        <Volume2 size={20} />
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 gap-2.5">
                                    {currentQ.choices?.map((choice) => {
                                        const isPicked = feedback?.selectedAnswer === choice;
                                        const isAnswer = choice === currentQ.word.meaning;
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
                                                onClick={() => handleSubmit(choice)}
                                                className={`p-3.5 rounded-2xl border-2 font-bold text-base text-left transition ${btnStyle}`}
                                            >
                                                {choice}
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {currentQ.type === "spelling" && (
                            <>
                                <div className="text-xs font-bold text-emerald-400">
                                    スペル想起（記憶から引き出してタイプしよう）
                                </div>
                                <div className="text-center space-y-2">
                                    <div className="text-3xl font-black text-white">
                                        {currentQ.word.meaning}
                                    </div>
                                    <div className="text-sm text-gray-300">
                                        {currentQ.word.clozeEn}
                                    </div>
                                    <div className="font-mono text-lg tracking-widest text-brand-yellow font-bold pt-1">
                                        {buildSpellingGuide(currentQ.word.word)}
                                    </div>
                                </div>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (inputVal.trim()) handleSubmit(inputVal);
                                    }}
                                    className="space-y-3"
                                >
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={inputVal}
                                        disabled={!!feedback}
                                        onChange={(e) => setInputVal(e.target.value)}
                                        placeholder="英単語を入力..."
                                        autoComplete="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        className="w-full bg-gray-900 border-2 border-gray-600 focus:border-brand-blue focus:outline-none rounded-2xl px-4 py-4 text-center text-2xl font-black text-white"
                                    />
                                    {!feedback && (
                                        <button
                                            type="submit"
                                            className="btn-primary w-full py-3.5 text-lg"
                                        >
                                            回答する
                                        </button>
                                    )}
                                </form>
                            </>
                        )}

                        {/* Immediate Feedback with Rhythm Breakdown */}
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
                                    <div className="flex items-center gap-2 font-black text-lg">
                                        {feedback.isCorrect ? (
                                            <>
                                                <CheckCircle2 className="text-emerald-400" />
                                                <span className="text-emerald-300">正解！</span>
                                            </>
                                        ) : (
                                            <>
                                                <XCircle className="text-rose-400" />
                                                <span className="text-rose-300">
                                                    正解は「{feedback.correctAnswer}」
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <span className="text-xs font-mono text-amber-300 bg-gray-900/70 px-2.5 py-1 rounded-full">
                                        {currentQ.word.stressGuide}
                                    </span>
                                </div>

                                <div className="bg-gray-900/60 p-3 rounded-xl space-y-2">
                                    <RhythmSentence
                                        tokens={currentQ.word.rhythmTokens}
                                        fullText={currentQ.word.sentenceEn}
                                        rate={1.0}
                                        enableBeatPractice
                                        compact
                                    />
                                    <div className="text-xs text-gray-400">
                                        {currentQ.word.sentenceJa}
                                    </div>
                                </div>

                                <div className="text-xs text-amber-200 flex items-start gap-1.5">
                                    <Ear size={14} className="shrink-0 mt-0.5 text-amber-400" />
                                    <span>{currentQ.word.rhythmTipJa}</span>
                                </div>

                                <button
                                    onClick={handleNext}
                                    className="btn-secondary w-full py-3 flex items-center justify-center gap-2"
                                >
                                    <span>
                                        {currentIdx + 1 < queue.length
                                            ? "次の問題へ"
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
