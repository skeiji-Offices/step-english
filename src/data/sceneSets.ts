import generatedScenesData from "./generatedScenes.json";

export interface RhythmToken {
    text: string;
    /** true = 内容語（強く・長く・高く）, false = 機能語（弱く・短く・ボソッと） */
    strong: boolean;
    /** Optional stressed syllable display, e.g. "BREAK-fast" */
    stressDisplay?: string;
    /** true if this token is the target study word */
    isTarget?: boolean;
}

export interface SceneWord {
    id: string;
    sceneId: string;
    word: string;
    meaning: string;
    partOfSpeech: string;
    sectionId: number;
    rank: string;
    /** Stressed syllable guide, e.g. "BREAK-fast" */
    stressGuide: string;
    visualHintJa: string;
    sentenceEn: string;
    sentenceJa: string;
    clozeEn: string;
    /** Rhythm breakdown of sentenceEn into Content (strong) vs Function (weak) words */
    rhythmTokens: RhythmToken[];
    /** Short Japanese tip on native pronunciation / linking / weak forms */
    rhythmTipJa: string;
}

export interface SceneSet {
    id: string;
    themeId: string;
    sectionId: number;
    levelLabel: string;
    sectionRange: string;
    categories: string[];
    titleJa: string;
    titleEn: string;
    descriptionJa: string;
    imagePath: string;
    storyEn: string;
    storyJa: string;
    storyTokens: RhythmToken[];
    words: SceneWord[];
}

export const SECTION_TABS = [
    { id: 1, shortLabel: "小・前半", label: "小学生前半" },
    { id: 2, shortLabel: "小・後半", label: "小学生後半" },
    { id: 3, shortLabel: "中1・前半", label: "中学1年生前半" },
    { id: 4, shortLabel: "中1・後半", label: "中学1年生後半" },
    { id: 5, shortLabel: "中2・前半", label: "中学2年生前半" },
    { id: 6, shortLabel: "中2・後半", label: "中学2年生後半" },
    { id: 7, shortLabel: "中3・前半", label: "中学3年生前半" },
    { id: 8, shortLabel: "中3・後半", label: "中学3年生後半" },
] as const;

export const ENGLISH_BASE_PATH = "/english";

function withBasePath(path: string): string {
    if (!path) return path;
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    if (path.startsWith(`${ENGLISH_BASE_PATH}/`)) return path;
    return `${ENGLISH_BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}

export const SCENE_SETS: SceneSet[] = (generatedScenesData as SceneSet[]).map(
    (scene) => ({
        ...scene,
        imagePath: withBasePath(scene.imagePath),
    })
);

export const ALL_SCENE_WORDS: SceneWord[] = SCENE_SETS.flatMap((s) => s.words);

const SCENE_MAP = new Map<string, SceneSet>(SCENE_SETS.map((s) => [s.id, s]));

export function getSceneById(sceneId: string): SceneSet | undefined {
    return SCENE_MAP.get(sceneId);
}

export function getScenesBySection(sectionId: number): SceneSet[] {
    return SCENE_SETS.filter((s) => s.sectionId === sectionId);
}
