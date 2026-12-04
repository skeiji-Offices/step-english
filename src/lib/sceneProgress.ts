export type MetacogRating = "known" | "unsure" | "new";

export interface WordMemoryState {
    wordId: string;
    sceneId: string;
    streak: number;
    intervalDays: number;
    nextReviewDate: string; // YYYY-MM-DD
    correctCount: number;
    wrongCount: number;
    lastRating?: MetacogRating;
    lastReviewedAt: string;
}

export interface SceneProgressStore {
    words: Record<string, WordMemoryState>;
    completedScenes: Record<string, string>; // sceneId -> ISO date
    summaryTestHistory: Array<{
        date: string;
        score: number;
        total: number;
        sceneIds: string[];
    }>;
}

const STORAGE_KEY = "step_english_scene_progress_v1";

const INTERVAL_LADDER = [1, 3, 7, 14, 30];

export function getTodayStr(): string {
    return new Date()
        .toLocaleDateString("ja-JP", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        })
        .replace(/\//g, "-");
}

export function addDaysToDate(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return dt
        .toLocaleDateString("ja-JP", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        })
        .replace(/\//g, "-");
}

export function loadSceneProgress(): SceneProgressStore {
    if (typeof window === "undefined") {
        return { words: {}, completedScenes: {}, summaryTestHistory: [] };
    }
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return { words: {}, completedScenes: {}, summaryTestHistory: [] };
        }
        const parsed = JSON.parse(raw) as Partial<SceneProgressStore>;
        return {
            words: parsed.words ?? {},
            completedScenes: parsed.completedScenes ?? {},
            summaryTestHistory: parsed.summaryTestHistory ?? [],
        };
    } catch {
        return { words: {}, completedScenes: {}, summaryTestHistory: [] };
    }
}

export function saveSceneProgress(store: SceneProgressStore): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
        console.error("Failed to save scene progress:", e);
    }
}

export function recordWordRetrieval(
    store: SceneProgressStore,
    wordId: string,
    sceneId: string,
    isCorrect: boolean,
    usedHint: boolean = false
): SceneProgressStore {
    const today = getTodayStr();
    const prev = store.words[wordId];

    let streak = prev?.streak ?? 0;
    let intervalDays = 1;

    if (isCorrect && !usedHint) {
        streak = streak + 1;
        const idx = Math.min(streak - 1, INTERVAL_LADDER.length - 1);
        intervalDays = INTERVAL_LADDER[idx];
    } else if (isCorrect && usedHint) {
        // Recalled only with visual hint -> schedule tomorrow for unassisted retrieval
        streak = Math.max(1, streak);
        intervalDays = 1;
    } else {
        // Missed -> reset streak, review today/tomorrow
        streak = 0;
        intervalDays = 0;
    }

    const updated: WordMemoryState = {
        wordId,
        sceneId,
        streak,
        intervalDays,
        nextReviewDate: addDaysToDate(today, intervalDays),
        correctCount: (prev?.correctCount ?? 0) + (isCorrect ? 1 : 0),
        wrongCount: (prev?.wrongCount ?? 0) + (isCorrect ? 0 : 1),
        lastRating: prev?.lastRating,
        lastReviewedAt: new Date().toISOString(),
    };

    const next: SceneProgressStore = {
        ...store,
        words: {
            ...store.words,
            [wordId]: updated,
        },
    };
    saveSceneProgress(next);
    return next;
}

export function recordMetacogRating(
    store: SceneProgressStore,
    wordId: string,
    sceneId: string,
    rating: MetacogRating
): SceneProgressStore {
    const today = getTodayStr();
    const prev = store.words[wordId];
    const updated: WordMemoryState = {
        wordId,
        sceneId,
        streak: prev?.streak ?? 0,
        intervalDays: prev?.intervalDays ?? 0,
        nextReviewDate: prev?.nextReviewDate ?? today,
        correctCount: prev?.correctCount ?? 0,
        wrongCount: prev?.wrongCount ?? 0,
        lastRating: rating,
        lastReviewedAt: new Date().toISOString(),
    };
    const next: SceneProgressStore = {
        ...store,
        words: {
            ...store.words,
            [wordId]: updated,
        },
    };
    saveSceneProgress(next);
    return next;
}

export function markSceneCompleted(
    store: SceneProgressStore,
    sceneId: string
): SceneProgressStore {
    const next: SceneProgressStore = {
        ...store,
        completedScenes: {
            ...store.completedScenes,
            [sceneId]: getTodayStr(),
        },
    };
    saveSceneProgress(next);
    return next;
}

export function recordSummaryTest(
    store: SceneProgressStore,
    score: number,
    total: number,
    sceneIds: string[]
): SceneProgressStore {
    const next: SceneProgressStore = {
        ...store,
        summaryTestHistory: [
            {
                date: new Date().toISOString(),
                score,
                total,
                sceneIds,
            },
            ...store.summaryTestHistory,
        ].slice(0, 20),
    };
    saveSceneProgress(next);
    return next;
}

export function isDueForReview(state: WordMemoryState | undefined): boolean {
    if (!state) return false;
    return state.nextReviewDate <= getTodayStr();
}
