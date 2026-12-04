"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
    Ear,
    Headphones,
    BookOpen,
    Music,
    Play,
    Sparkles,
    CheckCircle2,
    Volume2,
    ArrowRight,
    Search,
    X,
} from "lucide-react";
import {
    ALL_SCENE_WORDS,
    SCENE_SETS,
    SECTION_TABS,
    SceneWord,
} from "@/data/sceneSets";
import {
    LISTENING_EXAMPLE_LESSONS,
    ListeningProgressStore,
    loadListeningProgress,
    saveListeningProgress,
} from "@/data/listeningData";
import ListeningExamplesSection from "@/components/listening/ListeningExamplesSection";
import ListeningQuizView, {
    ListeningQuizMode,
} from "@/components/listening/ListeningQuizView";
import RhythmSentence, {
    speakEnglishWithRate,
} from "@/components/scene/RhythmSentence";
import { useAuth } from "@/contexts/AuthContext";
import { updateSessionStats, UserStats } from "@/lib/userStats";

type HubTab = "examples" | "practice" | "shadowing";

type ActiveQuiz = {
    mode: ListeningQuizMode;
    words: SceneWord[];
    title: string;
    subtitle: string;
    runKey: number;
};

export default function ListeningPage() {
    const router = useRouter();
    const { user, userData } = useAuth();

    const [progress, setProgress] = useState<ListeningProgressStore>({
        completedExamples: [],
        totalPracticed: 0,
        totalCorrect: 0,
        history: [],
    });
    const [activeTab, setActiveTab] = useState<HubTab>("examples");
    const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);

    // Practice setup state (by grade sections 1..5)
    const [selectedSections, setSelectedSections] = useState<number[]>([1, 2]);
    const [practiceRate, setPracticeRate] = useState<0.85 | 1.0 | 1.15>(1.0);
    const [questionCount, setQuestionCount] = useState<5 | 10 | 20>(10);

    // Shadowing room state (scaled for 86 scenes / 838 sentences)
    const [shadowSectionId, setShadowSectionId] = useState<number>(1);
    const [shadowSceneId, setShadowSceneId] = useState<string>(SCENE_SETS[0].id);
    const [shadowRate, setShadowRate] = useState<0.8 | 1.0 | 1.15>(1.0);
    const [shadowSearch, setShadowSearch] = useState<string>("");

    useEffect(() => {
        setProgress(loadListeningProgress());
    }, []);

    const shadowSectionScenes = useMemo(
        () => SCENE_SETS.filter((s) => s.sectionId === shadowSectionId),
        [shadowSectionId]
    );

    const activeShadowScene = useMemo(() => {
        const found = shadowSectionScenes.find((s) => s.id === shadowSceneId);
        return found ?? shadowSectionScenes[0] ?? SCENE_SETS[0];
    }, [shadowSectionScenes, shadowSceneId]);

    const searchedShadowWords = useMemo(() => {
        const q = shadowSearch.trim().toLowerCase();
        if (!q) return null;
        return ALL_SCENE_WORDS.filter(
            (w) =>
                w.word.toLowerCase().includes(q) ||
                w.meaning.toLowerCase().includes(q) ||
                w.sentenceEn.toLowerCase().includes(q)
        ).slice(0, 30);
    }, [shadowSearch]);

    const handleCompleteExample = (exampleId: string) => {
        setProgress((prev) => {
            if (prev.completedExamples.includes(exampleId)) return prev;
            const next: ListeningProgressStore = {
                ...prev,
                completedExamples: [...prev.completedExamples, exampleId],
            };
            saveListeningProgress(next);
            return next;
        });
    };

    const toggleSection = (sid: number) => {
        setSelectedSections((prev) =>
            prev.includes(sid)
                ? prev.length > 1
                    ? prev.filter((id) => id !== sid)
                    : prev
                : [...prev, sid].sort()
        );
    };

    const startQuiz = (mode: ListeningQuizMode, customWords?: SceneWord[]) => {
        const pool =
            customWords ??
            SCENE_SETS.filter((s) => selectedSections.includes(s.sectionId)).flatMap(
                (s) => s.words
            );
        const shuffled = [...pool].sort(() => Math.random() - 0.5);
        const picked = customWords
            ? shuffled
            : shuffled.slice(0, Math.min(questionCount, shuffled.length));

        setActiveQuiz({
            mode,
            words: picked,
            title:
                mode === "keyword_catch"
                    ? "基礎：内容語キャッチ"
                    : "実践：文字なしで意味キャッチ",
            subtitle:
                mode === "keyword_catch"
                    ? "弱い機能語は聞き流して、強いビートの1語を拾おう"
                    : "音声だけ聞いて場面と意味を丸ごとつかもう",
            runKey: Date.now(),
        });
    };

    const handleQuizFinish = async (score: number, total: number) => {
        const mode = activeQuiz?.mode ?? "keyword_catch";
        setProgress((prev) => {
            const next: ListeningProgressStore = {
                ...prev,
                totalPracticed: prev.totalPracticed + total,
                totalCorrect: prev.totalCorrect + score,
                history: [
                    { date: new Date().toISOString(), mode, score, total },
                    ...prev.history,
                ].slice(0, 15),
            };
            saveListeningProgress(next);
            return next;
        });

        if (user && userData) {
            try {
                await updateSessionStats(
                    user.uid,
                    userData as unknown as UserStats,
                    score,
                    total
                );
            } catch (e) {
                console.error("Optional listening EXP sync failed:", e);
            }
        }
    };

    if (activeQuiz) {
        return (
            <ListeningQuizView
                key={activeQuiz.runKey}
                mode={activeQuiz.mode}
                words={activeQuiz.words}
                title={activeQuiz.title}
                subtitle={activeQuiz.subtitle}
                initialRate={practiceRate}
                onFinish={handleQuizFinish}
                onBack={() => setActiveQuiz(null)}
                onRevenge={(missed) => startQuiz(activeQuiz.mode, missed)}
            />
        );
    }

    const completedExCount = progress.completedExamples.length;
    const accuracyPct =
        progress.totalPracticed > 0
            ? Math.round((progress.totalCorrect / progress.totalPracticed) * 100)
            : 0;

    return (
        <div className="min-h-screen bg-gray-900 text-gray-100 p-4 pb-24">
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Header */}
                <header className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                        onClick={() => router.push("/")}
                        className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-4 py-2 rounded-full border border-gray-700 text-sm font-bold transition"
                    >
                        ← ホーム
                    </button>
                    <button
                        onClick={() => router.push("/scene-study")}
                        className="text-xs font-bold px-3.5 py-2 rounded-full bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 transition flex items-center gap-1"
                    >
                        シーン単語学習へ
                        <ArrowRight size={13} />
                    </button>
                </header>

                {/* Hero Banner */}
                <motion.section
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gradient-to-br from-emerald-950/80 via-gray-800 to-gray-800 rounded-3xl border border-emerald-500/40 p-6 space-y-4 shadow-xl"
                >
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                            <Headphones size={13} />
                            リスニング専用コーナー（小〜中3全範囲・全{ALL_SCENE_WORDS.length}例文）
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
                            <Ear className="text-emerald-400 shrink-0" size={28} />
                            ビート・リスニング道場
                        </h1>
                        <p className="text-sm text-gray-300 leading-relaxed">
                            英語が聞き取れるカギは<strong>「強弱のリズム（ビート）」</strong>。5つの例題で仕組みとコツを体感したら、全{ALL_SCENE_WORDS.length}例文で耳とリズムを徹底トレーニングしよう！
                        </p>
                    </div>

                    {/* Compact Stats */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-gray-900/70 rounded-2xl p-3 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">例題クリア</div>
                            <div className="text-2xl font-black text-amber-400 mt-0.5">
                                {completedExCount}
                                <span className="text-xs text-gray-400 font-normal">
                                    {" "}
                                    / {LISTENING_EXAMPLE_LESSONS.length}
                                </span>
                            </div>
                        </div>
                        <div className="bg-gray-900/70 rounded-2xl p-3 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">聴いた問題数</div>
                            <div className="text-2xl font-black text-emerald-400 mt-0.5">
                                {progress.totalPracticed}
                                <span className="text-xs text-gray-400 font-normal"> 問</span>
                            </div>
                        </div>
                        <div className="bg-gray-900/70 rounded-2xl p-3 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">キャッチ率</div>
                            <div className="text-2xl font-black text-brand-blue mt-0.5">
                                {progress.totalPracticed > 0 ? `${accuracyPct}%` : "—"}
                            </div>
                        </div>
                    </div>
                </motion.section>

                {/* 3 Main Mode Tabs */}
                <nav className="grid grid-cols-3 gap-2 bg-gray-800/80 p-1.5 rounded-2xl border border-gray-700">
                    {(
                        [
                            {
                                id: "examples",
                                label: "1. 例題で学ぶ",
                                sub: `仕組みとコツ(${LISTENING_EXAMPLE_LESSONS.length}題)`,
                                icon: BookOpen,
                            },
                            {
                                id: "practice",
                                label: "2. 実践テスト",
                                sub: "耳でキャッチ",
                                icon: Headphones,
                            },
                            {
                                id: "shadowing",
                                label: "3. ビート音読",
                                sub: `全${ALL_SCENE_WORDS.length}例文`,
                                icon: Music,
                            },
                        ] as const
                    ).map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2.5 px-2 rounded-xl transition flex flex-col items-center justify-center gap-0.5 ${
                                    active
                                        ? "bg-emerald-600 text-white shadow-md"
                                        : "text-gray-400 hover:text-gray-200 hover:bg-gray-700/50"
                                }`}
                            >
                                <span className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
                                    <Icon size={15} />
                                    {tab.label}
                                </span>
                                <span
                                    className={`text-[10px] ${
                                        active ? "text-emerald-100" : "text-gray-500"
                                    }`}
                                >
                                    {tab.sub}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                {/* TAB 1: Interactive Examples */}
                {activeTab === "examples" && (
                    <ListeningExamplesSection
                        completedExamples={progress.completedExamples}
                        onCompleteExample={handleCompleteExample}
                        onStartPractice={() => setActiveTab("practice")}
                    />
                )}

                {/* TAB 2: Listening Practice Tests */}
                {activeTab === "practice" && (
                    <section className="space-y-5">
                        <div className="bg-gray-800 rounded-3xl border border-gray-700 p-5 space-y-4">
                            <h2 className="text-base font-black text-white flex items-center gap-2">
                                <Sparkles size={18} className="text-emerald-400" />
                                出題範囲（学年）とスピードをえらぼう
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {SECTION_TABS.map((sec) => {
                                    const checked = selectedSections.includes(sec.id);
                                    const cnt = SCENE_SETS.filter(
                                        (s) => s.sectionId === sec.id
                                    ).reduce((acc, s) => acc + s.words.length, 0);
                                    return (
                                        <button
                                            key={sec.id}
                                            onClick={() => toggleSection(sec.id)}
                                            className={`text-left px-3 py-2.5 rounded-xl border transition ${
                                                checked
                                                    ? "bg-emerald-500/20 border-emerald-400 text-white"
                                                    : "bg-gray-900/50 border-gray-700 text-gray-500"
                                            }`}
                                        >
                                            <div className="text-xs font-black">
                                                {sec.shortLabel}
                                            </div>
                                            <div className="text-[10px] text-gray-400">
                                                {cnt}例文
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div className="space-y-1.5">
                                    <div className="text-xs font-bold text-gray-300">
                                        音声スピード：
                                    </div>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {(
                                            [
                                                { val: 0.85, label: "0.85x ゆっくり" },
                                                { val: 1.0, label: "1.0x 標準" },
                                                { val: 1.15, label: "1.15x 速め" },
                                            ] as const
                                        ).map((s) => (
                                            <button
                                                key={s.val}
                                                onClick={() => setPracticeRate(s.val)}
                                                className={`py-2 rounded-xl text-xs font-bold border transition ${
                                                    practiceRate === s.val
                                                        ? "bg-brand-blue/25 border-brand-blue text-blue-200"
                                                        : "bg-gray-900/60 border-gray-700 text-gray-400"
                                                }`}
                                            >
                                                {s.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="text-xs font-bold text-gray-300">
                                        問題数：
                                    </div>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {([5, 10, 20] as const).map((cnt) => (
                                            <button
                                                key={cnt}
                                                onClick={() => setQuestionCount(cnt)}
                                                className={`py-2 rounded-xl text-xs font-bold border transition ${
                                                    questionCount === cnt
                                                        ? "bg-amber-500/20 border-amber-400 text-amber-300"
                                                        : "bg-gray-900/60 border-gray-700 text-gray-400"
                                                }`}
                                            >
                                                {cnt} 問
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Two Dedicated Listening Modes */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="bg-gray-800 rounded-3xl border border-amber-500/40 p-5 flex flex-col justify-between space-y-4 shadow-lg">
                                <div className="space-y-2">
                                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                                        STEP 1：基礎トレーニング
                                    </span>
                                    <h3 className="text-xl font-black text-white">
                                        内容語キャッチ
                                    </h3>
                                    <p className="text-xs text-gray-300 leading-relaxed">
                                        弱い機能語（at the / in the 等）は見せた状態で、<strong>強く発音される主役の単語（★）</strong>を耳でキャッチする練習です。
                                    </p>
                                </div>
                                <button
                                    onClick={() => startQuiz("keyword_catch")}
                                    className="w-full py-3 rounded-2xl bg-brand-orange hover:bg-orange-500 text-white font-black text-sm flex items-center justify-center gap-2 transition"
                                >
                                    <Play size={16} fill="currentColor" />
                                    基礎トレーニングを始める
                                </button>
                            </div>

                            <div className="bg-gray-800 rounded-3xl border border-emerald-500/40 p-5 flex flex-col justify-between space-y-4 shadow-lg">
                                <div className="space-y-2">
                                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                                        STEP 2：実践チャレンジ
                                    </span>
                                    <h3 className="text-xl font-black text-white">
                                        文字なしで意味キャッチ
                                    </h3>
                                    <p className="text-xs text-gray-300 leading-relaxed">
                                        英文を見ずに音声だけを聞き、強いキーワードの組み合わせから<strong>「どんな場面・意味か」</strong>を丸ごと聞き取る実践テストです！
                                    </p>
                                </div>
                                <button
                                    onClick={() => startQuiz("meaning_catch")}
                                    className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center gap-2 transition"
                                >
                                    <Headphones size={16} />
                                    実践テストを始める
                                </button>
                            </div>
                        </div>

                        {progress.history.length > 0 && (
                            <div className="bg-gray-800/70 rounded-2xl border border-gray-700 p-4 space-y-2">
                                <div className="text-xs font-bold text-gray-400">
                                    最近のリスニング記録
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {progress.history.slice(0, 6).map((h, i) => (
                                        <span
                                            key={i}
                                            className="text-xs px-3 py-1 rounded-full bg-gray-900 border border-gray-700 text-gray-300"
                                        >
                                            {h.mode === "keyword_catch" ? "基礎" : "実践"}：
                                            <span className="font-mono font-bold text-white ml-1">
                                                {h.score}/{h.total}
                                            </span>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {/* TAB 3: Beat Shadowing & Listening Room (Scaled to 86 scenes / 838 sentences) */}
                {activeTab === "shadowing" && (
                    <section className="space-y-4">
                        <div className="bg-gray-800 rounded-3xl border border-gray-700 p-4 space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <div className="relative flex-1 min-w-[200px]">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    />
                                    <input
                                        type="text"
                                        value={shadowSearch}
                                        onChange={(e) => setShadowSearch(e.target.value)}
                                        placeholder={`全${ALL_SCENE_WORDS.length}例文から単語や意味で検索...`}
                                        className="w-full bg-gray-900 border border-gray-700 focus:border-emerald-400 focus:outline-none rounded-full pl-9 pr-8 py-1.5 text-xs text-white placeholder-gray-500"
                                    />
                                    {shadowSearch && (
                                        <button
                                            onClick={() => setShadowSearch("")}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] text-gray-400">速度:</span>
                                    {([0.8, 1.0, 1.15] as const).map((r) => (
                                        <button
                                            key={r}
                                            onClick={() => setShadowRate(r)}
                                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                                                shadowRate === r
                                                    ? "bg-brand-blue/25 border-brand-blue text-blue-200"
                                                    : "bg-gray-900 border-gray-700 text-gray-400"
                                            }`}
                                        >
                                            {r}x
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {!shadowSearch && (
                                <>
                                    {/* Grade section tabs */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                        {SECTION_TABS.map((sec) => (
                                            <button
                                                key={sec.id}
                                                onClick={() => {
                                                    setShadowSectionId(sec.id);
                                                    const first = SCENE_SETS.find(
                                                        (s) => s.sectionId === sec.id
                                                    );
                                                    if (first) setShadowSceneId(first.id);
                                                }}
                                                className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                                                    shadowSectionId === sec.id
                                                        ? "bg-emerald-600/25 border-emerald-400 text-white"
                                                        : "bg-gray-900/60 border-gray-700 text-gray-400 hover:text-gray-200"
                                                }`}
                                            >
                                                {sec.shortLabel}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Scene picker dropdown for the selected grade */}
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <label className="text-xs font-bold text-gray-300 shrink-0">
                                            シーン選択（{shadowSectionScenes.length}件）：
                                        </label>
                                        <select
                                            value={activeShadowScene.id}
                                            onChange={(e) => setShadowSceneId(e.target.value)}
                                            className="flex-1 bg-gray-900 border border-gray-700 focus:border-emerald-400 focus:outline-none rounded-xl px-3 py-2 text-xs font-bold text-white"
                                        >
                                            {shadowSectionScenes.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.titleJa}（{s.categories.join("・")} / {s.words.length}語）
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Search Results Mode */}
                        {searchedShadowWords ? (
                            <div className="space-y-3">
                                <div className="text-xs text-gray-400 px-1">
                                    検索結果：{searchedShadowWords.length}件（最大30件表示）
                                </div>
                                {searchedShadowWords.map((item, i) => (
                                    <div
                                        key={item.id}
                                        className="bg-gray-800 rounded-2xl border border-gray-700 p-4 space-y-3"
                                    >
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] px-2 py-0.5 rounded bg-gray-700 text-gray-300">
                                                    {item.rank}
                                                </span>
                                                <span className="font-black text-brand-yellow">
                                                    {item.word}
                                                </span>
                                                <span className="text-xs text-gray-300">
                                                    （{item.meaning}）
                                                </span>
                                            </div>
                                            <span className="text-[11px] font-mono text-amber-300">
                                                #{i + 1} {item.stressGuide}
                                            </span>
                                        </div>
                                        <div className="bg-gray-900/60 p-3 rounded-xl space-y-2">
                                            <RhythmSentence
                                                tokens={item.rhythmTokens}
                                                fullText={item.sentenceEn}
                                                rate={shadowRate}
                                                enableBeatPractice
                                                compact
                                            />
                                            <p className="text-xs text-gray-300">
                                                意味：{item.sentenceJa}
                                            </p>
                                        </div>
                                        <div className="text-xs text-amber-200 flex items-start gap-1.5">
                                            <CheckCircle2
                                                size={14}
                                                className="shrink-0 mt-0.5 text-amber-400"
                                            />
                                            <span>{item.rhythmTipJa}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <>
                                {/* Scene Story Beat Practice */}
                                <div className="bg-gray-800 rounded-3xl border border-gray-700 overflow-hidden shadow-lg">
                                    <div className="grid grid-cols-1 sm:grid-cols-3">
                                        <div className="aspect-video sm:aspect-auto bg-gray-950">
                                            <img
                                                src={activeShadowScene.imagePath}
                                                alt={activeShadowScene.titleJa}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <div className="sm:col-span-2 p-4 space-y-3">
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <h3 className="font-black text-white">
                                                    {activeShadowScene.titleJa}（ストーリー通し聞き）
                                                </h3>
                                                <button
                                                    onClick={() =>
                                                        speakEnglishWithRate(
                                                            activeShadowScene.storyEn,
                                                            shadowRate
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-brand-blue/20 text-blue-300 border border-brand-blue/40"
                                                >
                                                    <Volume2 size={13} />
                                                    再生 ({shadowRate}x)
                                                </button>
                                            </div>
                                            <RhythmSentence
                                                tokens={activeShadowScene.storyTokens}
                                                fullText={activeShadowScene.storyEn}
                                                rate={shadowRate}
                                                enableBeatPractice
                                                compact
                                            />
                                            <p className="text-xs text-gray-400">
                                                {activeShadowScene.storyJa}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Individual Sentences in Selected Scene */}
                                <div className="space-y-3">
                                    {activeShadowScene.words.map((item, i) => (
                                        <div
                                            key={item.id}
                                            className="bg-gray-800 rounded-2xl border border-gray-700 p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-700 text-gray-300">
                                                        #{i + 1}
                                                    </span>
                                                    <span className="font-black text-brand-yellow">
                                                        {item.word}
                                                    </span>
                                                    <span className="text-xs text-gray-300">
                                                        （{item.meaning}）
                                                    </span>
                                                </div>
                                                <span className="text-[11px] font-mono text-amber-300">
                                                    {item.stressGuide}
                                                </span>
                                            </div>

                                            <div className="bg-gray-900/60 p-3 rounded-xl space-y-2">
                                                <RhythmSentence
                                                    tokens={item.rhythmTokens}
                                                    fullText={item.sentenceEn}
                                                    rate={shadowRate}
                                                    enableBeatPractice
                                                    compact
                                                />
                                                <p className="text-xs text-gray-300">
                                                    意味：{item.sentenceJa}
                                                </p>
                                            </div>

                                            <div className="text-xs text-amber-200 flex items-start gap-1.5">
                                                <CheckCircle2
                                                    size={14}
                                                    className="shrink-0 mt-0.5 text-amber-400"
                                                />
                                                <span>{item.rhythmTipJa}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}
