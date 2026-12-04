"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
    Sparkles,
    Brain,
    CalendarClock,
    CheckCircle2,
    Layers,
    Play,
    BookOpen,
    Award,
    RotateCcw,
    Ear,
    Search,
    X,
} from "lucide-react";
import {
    ALL_SCENE_WORDS,
    SCENE_SETS,
    SECTION_TABS,
    SceneSet,
    SceneWord,
} from "@/data/sceneSets";
import {
    isDueForReview,
    loadSceneProgress,
    markSceneCompleted,
    MetacogRating,
    recordMetacogRating,
    recordSummaryTest,
    recordWordRetrieval,
    SceneProgressStore,
} from "@/lib/sceneProgress";
import SceneInputView from "@/components/scene/SceneInputView";
import SceneQuizView, { QuizQuestionStyle } from "@/components/scene/SceneQuizView";
import { useAuth } from "@/contexts/AuthContext";
import { updateSessionStats, UserStats } from "@/lib/userStats";

type ActiveView =
    | { kind: "hub" }
    | { kind: "scene_input"; scene: SceneSet }
    | { kind: "scene_quiz"; scene: SceneSet; runKey: number }
    | {
          kind: "summary_test";
          words: SceneWord[];
          title: string;
          subtitle: string;
          sceneIds: string[];
          runKey: number;
      };

export default function SceneStudyPage() {
    const router = useRouter();
    const { user, userData } = useAuth();

    const [progress, setProgress] = useState<SceneProgressStore>({
        words: {},
        completedScenes: {},
        summaryTestHistory: [],
    });
    const [view, setView] = useState<ActiveView>({ kind: "hub" });

    // Browsing filters for 86 scenes
    const [activeSectionId, setActiveSectionId] = useState<number>(1);
    const [activeCategory, setActiveCategory] = useState<string>("すべて");
    const [searchQuery, setSearchQuery] = useState<string>("");

    // Summary test setup (by grade section or studied scenes)
    const [summarySections, setSummarySections] = useState<number[]>([1, 2]);
    const [studiedOnly, setStudiedOnly] = useState<boolean>(false);
    const [summaryStyle, setSummaryStyle] = useState<QuizQuestionStyle>("mixed");
    const [summaryCount, setSummaryCount] = useState<10 | 20 | 30>(10);

    useEffect(() => {
        setProgress(loadSceneProgress());
    }, []);

    const statsSummary = useMemo(() => {
        const masteredCount = ALL_SCENE_WORDS.filter(
            (w) => (progress.words[w.id]?.streak ?? 0) >= 2
        ).length;
        const dueWords = ALL_SCENE_WORDS.filter((w) =>
            isDueForReview(progress.words[w.id])
        );
        const completedSceneCount = SCENE_SETS.filter(
            (s) => !!progress.completedScenes[s.id]
        ).length;
        return { masteredCount, dueWords, completedSceneCount };
    }, [progress]);

    const sectionCategories = useMemo(() => {
        const cats = new Set<string>();
        SCENE_SETS.filter((s) => s.sectionId === activeSectionId).forEach((s) =>
            s.categories.forEach((c) => cats.add(c))
        );
        return ["すべて", ...Array.from(cats)];
    }, [activeSectionId]);

    const filteredScenes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (q) {
            return SCENE_SETS.filter(
                (s) =>
                    s.titleJa.toLowerCase().includes(q) ||
                    s.titleEn.toLowerCase().includes(q) ||
                    s.categories.some((c) => c.toLowerCase().includes(q)) ||
                    s.words.some(
                        (w) =>
                            w.word.toLowerCase().includes(q) ||
                            w.meaning.toLowerCase().includes(q)
                    )
            );
        }
        return SCENE_SETS.filter((s) => {
            if (s.sectionId !== activeSectionId) return false;
            if (activeCategory !== "すべて" && !s.categories.includes(activeCategory)) {
                return false;
            }
            return true;
        });
    }, [activeSectionId, activeCategory, searchQuery]);

    const toggleSummarySection = (sid: number) => {
        setSummarySections((prev) =>
            prev.includes(sid)
                ? prev.length > 1
                    ? prev.filter((id) => id !== sid)
                    : prev
                : [...prev, sid].sort()
        );
    };

    const handleRateWord = (
        wordId: string,
        sceneId: string,
        rating: MetacogRating
    ) => {
        setProgress((prev) => recordMetacogRating(prev, wordId, sceneId, rating));
    };

    const handleRecordWordResult = (
        wordId: string,
        sceneId: string,
        isCorrect: boolean,
        usedHint: boolean
    ) => {
        setProgress((prev) =>
            recordWordRetrieval(prev, wordId, sceneId, isCorrect, usedHint)
        );
    };

    const syncExpIfLoggedIn = async (score: number, total: number) => {
        if (!user || !userData) return;
        try {
            await updateSessionStats(
                user.uid,
                userData as unknown as UserStats,
                score,
                total
            );
        } catch (e) {
            console.error("Optional EXP sync failed:", e);
        }
    };

    const startSummaryTest = (overrideSectionIds?: number[]) => {
        let targetScenes: SceneSet[];
        let subtitle: string;

        if (studiedOnly && !overrideSectionIds) {
            targetScenes = SCENE_SETS.filter((s) => !!progress.completedScenes[s.id]);
            if (targetScenes.length === 0) {
                targetScenes = SCENE_SETS.filter((s) =>
                    summarySections.includes(s.sectionId)
                );
                subtitle = `選択学年からシャッフル出題`;
            } else {
                subtitle = `学習済み ${targetScenes.length} シーンから横断出題`;
            }
        } else {
            const secs = overrideSectionIds ?? summarySections;
            targetScenes = SCENE_SETS.filter((s) => secs.includes(s.sectionId));
            subtitle = `選択した ${secs.length} 学年（${targetScenes.length}シーン）から横断出題`;
        }

        const pool = targetScenes.flatMap((s) => s.words);
        const shuffled = [...pool].sort(() => Math.random() - 0.5);
        const picked = shuffled.slice(0, Math.min(summaryCount, pool.length));

        setView({
            kind: "summary_test",
            words: picked,
            title: "横断まとめテスト",
            subtitle: `${subtitle}・${picked.length}問`,
            sceneIds: Array.from(new Set(picked.map((w) => w.sceneId))),
            runKey: Date.now(),
        });
    };

    const startDueReviewTest = () => {
        if (statsSummary.dueWords.length === 0) return;
        const picked = [...statsSummary.dueWords]
            .sort(() => Math.random() - 0.5)
            .slice(0, 20);
        setView({
            kind: "summary_test",
            words: picked,
            title: "今日のインターバル復習テスト",
            subtitle: `忘れかけたタイミングの${picked.length}単語を再テスト`,
            sceneIds: Array.from(new Set(picked.map((w) => w.sceneId))),
            runKey: Date.now(),
        });
    };

    // Active Views
    if (view.kind === "scene_input") {
        return (
            <SceneInputView
                scene={view.scene}
                onBack={() => setView({ kind: "hub" })}
                onRateWord={(wordId, rating) =>
                    handleRateWord(wordId, view.scene.id, rating)
                }
                onStartSceneQuiz={() =>
                    setView({
                        kind: "scene_quiz",
                        scene: view.scene,
                        runKey: Date.now(),
                    })
                }
            />
        );
    }

    if (view.kind === "scene_quiz") {
        return (
            <SceneQuizView
                key={view.runKey}
                title={`${view.scene.titleJa}：直後リトリーバル`}
                subtitle={`シーン画像をヒントに${view.scene.words.length}単語を思い出そう`}
                words={view.scene.words}
                mode="scene_retrieval"
                questionStyle="mixed"
                progress={progress}
                onRecordResult={handleRecordWordResult}
                onFinish={(score, total) => {
                    setProgress((prev) => markSceneCompleted(prev, view.scene.id));
                    syncExpIfLoggedIn(score, total);
                }}
                onBack={() => setView({ kind: "hub" })}
                onStartSummary={() => startSummaryTest([view.scene.sectionId])}
                onStartRevenge={(missed) =>
                    setView({
                        kind: "summary_test",
                        words: missed,
                        title: `${view.scene.titleJa}：リベンジテスト`,
                        subtitle: "間違えた単語を今すぐ定着させよう",
                        sceneIds: [view.scene.id],
                        runKey: Date.now(),
                    })
                }
            />
        );
    }

    if (view.kind === "summary_test") {
        return (
            <SceneQuizView
                key={view.runKey}
                title={view.title}
                subtitle={view.subtitle}
                words={view.words}
                mode="summary_test"
                questionStyle={summaryStyle}
                progress={progress}
                onRecordResult={handleRecordWordResult}
                onFinish={(score, total) => {
                    setProgress((prev) =>
                        recordSummaryTest(prev, score, total, view.sceneIds)
                    );
                    syncExpIfLoggedIn(score, total);
                }}
                onBack={() => setView({ kind: "hub" })}
                onStartRevenge={(missed) =>
                    setView({
                        kind: "summary_test",
                        words: missed,
                        title: "間違いリベンジテスト",
                        subtitle: "悔しさを記憶の接着剤にしよう！",
                        sceneIds: view.sceneIds,
                        runKey: Date.now(),
                    })
                }
            />
        );
    }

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
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => router.push("/listening")}
                            className="text-xs font-bold px-3.5 py-2 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 flex items-center gap-1.5 transition"
                        >
                            <Ear size={13} />
                            リスニング道場へ →
                        </button>
                        <span className="text-xs font-bold px-3 py-2 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/40 flex items-center gap-1.5">
                            <Sparkles size={13} />
                            小〜中3全範囲（{ALL_SCENE_WORDS.length}語）
                        </span>
                    </div>
                </header>

                {/* Hero & Overall Progress */}
                <motion.section
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gradient-to-br from-gray-800 via-gray-800 to-indigo-950/60 rounded-3xl border border-gray-700 p-6 space-y-4 shadow-xl"
                >
                    <div className="space-y-1.5">
                        <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
                            <Brain className="text-brand-orange shrink-0" size={28} />
                            シーンで覚える × まとめテスト
                        </h1>
                        <p className="text-sm text-gray-300 leading-relaxed">
                            小学生前半〜中学3年生後半の<strong>全{ALL_SCENE_WORDS.length}単語（{SCENE_SETS.length}シーン）</strong>をイラスト＆ストーリーで覚え、リトリーバルテストとインターバル復習で定着させます。
                        </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-gray-900/70 rounded-2xl p-3.5 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">完了シーン</div>
                            <div className="text-2xl font-black text-brand-orange mt-0.5">
                                {statsSummary.completedSceneCount}
                                <span className="text-xs text-gray-400 font-normal">
                                    {" "}
                                    / {SCENE_SETS.length}
                                </span>
                            </div>
                        </div>
                        <div className="bg-gray-900/70 rounded-2xl p-3.5 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">定着した単語</div>
                            <div className="text-2xl font-black text-emerald-400 mt-0.5">
                                {statsSummary.masteredCount}
                                <span className="text-xs text-gray-400 font-normal">
                                    {" "}
                                    / {ALL_SCENE_WORDS.length}
                                </span>
                            </div>
                        </div>
                        <div className="bg-gray-900/70 rounded-2xl p-3.5 border border-gray-700/80 text-center">
                            <div className="text-[11px] text-gray-400 font-bold">今日の復習</div>
                            <div className="text-2xl font-black text-brand-blue mt-0.5">
                                {statsSummary.dueWords.length}
                                <span className="text-xs text-gray-400 font-normal"> 語</span>
                            </div>
                        </div>
                    </div>

                    {statsSummary.dueWords.length > 0 && (
                        <button
                            onClick={startDueReviewTest}
                            className="w-full py-3 rounded-2xl bg-brand-blue hover:bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition"
                        >
                            <CalendarClock size={18} />
                            今日のインターバル復習テストを始める（対象 {statsSummary.dueWords.length}語）
                        </button>
                    )}
                </motion.section>

                {/* Cross-Scene Summary Test Panel (Top-level quick access!) */}
                <section className="bg-gray-800 rounded-3xl border border-gray-700 p-5 sm:p-6 space-y-4 shadow-xl">
                    <div className="space-y-1">
                        <h2 className="text-lg font-black text-white flex items-center gap-2">
                            <Layers size={20} className="text-brand-blue" />
                            横断まとめテスト（リトリーバル × シャッフル）
                        </h2>
                        <p className="text-xs text-gray-400">
                            選んだ学年の単語をシャッフルして画像なしで出題します。学習前の<strong>「プレテスト」</strong>としても効果抜群！
                        </p>
                    </div>

                    {/* Section scope selection */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-gray-300">出題範囲の学年：</span>
                            {statsSummary.completedSceneCount > 0 && (
                                <button
                                    onClick={() => setStudiedOnly((v) => !v)}
                                    className={`text-xs font-bold px-3 py-1 rounded-full border transition ${
                                        studiedOnly
                                            ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                                            : "bg-gray-900 border-gray-700 text-gray-400"
                                    }`}
                                >
                                    学習済みシーンのみ：{studiedOnly ? "ON" : "OFF"}
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {SECTION_TABS.map((sec) => {
                                const checked = summarySections.includes(sec.id);
                                const wordCnt = SCENE_SETS.filter(
                                    (s) => s.sectionId === sec.id
                                ).reduce((acc, s) => acc + s.words.length, 0);
                                return (
                                    <button
                                        key={sec.id}
                                        disabled={studiedOnly}
                                        onClick={() => toggleSummarySection(sec.id)}
                                        className={`px-3 py-2 rounded-xl border text-left transition ${
                                            studiedOnly
                                                ? "opacity-40 bg-gray-900 border-gray-800 text-gray-500"
                                                : checked
                                                ? "bg-brand-blue/25 border-brand-blue text-white"
                                                : "bg-gray-900/60 border-gray-700 text-gray-400"
                                        }`}
                                    >
                                        <div className="text-xs font-black">{sec.shortLabel}</div>
                                        <div className="text-[10px] text-gray-400">{wordCnt}語</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <div className="text-xs font-bold text-gray-300">出題形式：</div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {(
                                    [
                                        { id: "mixed", label: "ミックス" },
                                        { id: "choice_only", label: "4択のみ" },
                                        { id: "spelling_focus", label: "スペル重視" },
                                        { id: "beat_listening", label: "聴き取り" },
                                    ] as const
                                ).map((opt) => (
                                    <button
                                        key={opt.id}
                                        onClick={() => setSummaryStyle(opt.id)}
                                        className={`py-2 px-1 rounded-xl text-xs font-bold border transition ${
                                            summaryStyle === opt.id
                                                ? "bg-brand-orange/25 border-brand-orange text-brand-orange"
                                                : "bg-gray-900/60 border-gray-700 text-gray-400"
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="text-xs font-bold text-gray-300">問題数：</div>
                            <div className="grid grid-cols-3 gap-1.5">
                                {([10, 20, 30] as const).map((cnt) => (
                                    <button
                                        key={cnt}
                                        onClick={() => setSummaryCount(cnt)}
                                        className={`py-2 rounded-xl text-xs font-bold border transition ${
                                            summaryCount === cnt
                                                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                                : "bg-gray-900/60 border-gray-700 text-gray-400"
                                        }`}
                                    >
                                        {cnt} 問
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => startSummaryTest()}
                        className="btn-primary w-full py-3.5 text-base flex items-center justify-center gap-2"
                    >
                        <Award size={20} />
                        まとめテストをスタート！
                    </button>

                    {progress.summaryTestHistory.length > 0 && (
                        <div className="pt-3 border-t border-gray-700/80 space-y-2">
                            <div className="text-xs font-bold text-gray-400 flex items-center gap-1.5">
                                <RotateCcw size={13} />
                                最近のまとめテスト記録
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {progress.summaryTestHistory.slice(0, 5).map((h, idx) => (
                                    <span
                                        key={idx}
                                        className="text-xs px-3 py-1 rounded-full bg-gray-900 border border-gray-700 text-gray-300 font-mono"
                                    >
                                        {h.score}/{h.total}問正解（
                                        {Math.round((h.score / Math.max(1, h.total)) * 100)}%）
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </section>

                {/* Scene Browser with Section Tabs, Category Filter & Search */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-3 px-1">
                        <h2 className="text-base font-black text-white flex items-center gap-2">
                            <BookOpen size={18} className="text-brand-orange" />
                            シーンを選んで学習（全{SCENE_SETS.length}シーン）
                        </h2>

                        {/* Search box */}
                        <div className="relative w-full sm:w-64">
                            <Search
                                size={15}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="単語・意味・テーマを検索..."
                                className="w-full bg-gray-800 border border-gray-700 focus:border-brand-blue focus:outline-none rounded-full pl-9 pr-8 py-1.5 text-xs text-white placeholder-gray-500"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Grade Section Tabs */}
                    {!searchQuery && (
                        <>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {SECTION_TABS.map((tab) => {
                                    const secScenes = SCENE_SETS.filter(
                                        (s) => s.sectionId === tab.id
                                    );
                                    const doneCnt = secScenes.filter(
                                        (s) => !!progress.completedScenes[s.id]
                                    ).length;
                                    const active = activeSectionId === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            onClick={() => {
                                                setActiveSectionId(tab.id);
                                                setActiveCategory("すべて");
                                            }}
                                            className={`p-3 rounded-2xl border text-left transition ${
                                                active
                                                    ? "bg-brand-orange/20 border-brand-orange text-white shadow-md"
                                                    : "bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200"
                                            }`}
                                        >
                                            <div className="text-xs font-black">
                                                {tab.label}
                                            </div>
                                            <div className="text-[11px] text-gray-400 mt-0.5 font-mono">
                                                {doneCnt}/{secScenes.length} シーン
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Category Pills */}
                            <div className="flex flex-wrap gap-1.5">
                                {sectionCategories.map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => setActiveCategory(cat)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                                            activeCategory === cat
                                                ? "bg-indigo-500/25 border-indigo-400 text-indigo-200"
                                                : "bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200"
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}

                    {/* Scene Cards Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredScenes.map((scene) => {
                            const isDone = !!progress.completedScenes[scene.id];
                            const learnedInScene = scene.words.filter(
                                (w) => (progress.words[w.id]?.correctCount ?? 0) > 0
                            ).length;

                            return (
                                <motion.div
                                    key={scene.id}
                                    whileHover={{ y: -2 }}
                                    className="bg-gray-800 rounded-2xl border border-gray-700 overflow-hidden flex flex-col shadow-lg"
                                >
                                    <div className="relative aspect-video bg-gray-950">
                                        <img
                                            src={scene.imagePath}
                                            alt={scene.titleJa}
                                            loading="lazy"
                                            className="w-full h-full object-cover"
                                        />
                                        <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-900/80 text-white backdrop-blur">
                                            {scene.levelLabel}
                                        </span>
                                        {isDone && (
                                            <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600/90 text-white flex items-center gap-1">
                                                <CheckCircle2 size={11} />
                                                学習済
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                                        <div className="space-y-1.5">
                                            <div className="flex items-baseline justify-between gap-2">
                                                <h3 className="font-black text-base text-white leading-snug">
                                                    {scene.titleJa}
                                                </h3>
                                                <span className="text-[11px] text-gray-400 font-mono shrink-0">
                                                    {learnedInScene}/{scene.words.length}語
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {scene.categories.map((c) => (
                                                    <span
                                                        key={c}
                                                        className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-bold"
                                                    >
                                                        {c}
                                                    </span>
                                                ))}
                                            </div>
                                            <p className="text-xs text-gray-400 line-clamp-2">
                                                {scene.descriptionJa}
                                            </p>
                                            <div className="flex flex-wrap gap-1 pt-0.5">
                                                {scene.words.slice(0, 6).map((w) => (
                                                    <span
                                                        key={w.id}
                                                        className="text-[10px] px-1.5 py-0.5 rounded bg-gray-900 text-gray-300 border border-gray-700"
                                                    >
                                                        {w.word}
                                                    </span>
                                                ))}
                                                {scene.words.length > 6 && (
                                                    <span className="text-[10px] px-1.5 py-0.5 text-gray-400">
                                                        +{scene.words.length - 6}語
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            onClick={() =>
                                                setView({ kind: "scene_input", scene })
                                            }
                                            className="w-full py-2.5 rounded-xl bg-brand-orange hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                                        >
                                            <Play size={14} fill="currentColor" />
                                            {isDone ? "もう一度シーン学習" : "シーン学習を始める"}
                                        </button>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>

                    {filteredScenes.length === 0 && (
                        <div className="text-center py-10 text-sm text-gray-400 bg-gray-800/50 rounded-2xl border border-gray-700">
                            条件に合うシーンが見つかりませんでした。検索ワードを変えてみてください。
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
