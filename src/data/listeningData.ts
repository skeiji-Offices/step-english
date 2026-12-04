import { RhythmToken } from "./sceneSets";

export interface ListeningExampleLesson {
    id: string;
    stepNumber: number;
    badge: string;
    titleJa: string;
    whyItMattersJa: string;
    sentenceEn: string;
    sentenceJa: string;
    flatWords: string[];
    rhythmTokens: RhythmToken[];
    /** Keywords only — proves meaning comes through even if function words disappear */
    keywordsOnly: Array<{ en: string; ja: string }>;
    takeawayJa: string;
}

export const LISTENING_EXAMPLE_LESSONS: ListeningExampleLesson[] = [
    {
        id: "ex-content-vs-function",
        stepNumber: 1,
        badge: "例題 1：強弱のルール",
        titleJa: "全部を均等に聞こうとしない！「主役（内容語）」だけ拾おう",
        whyItMattersJa:
            "日本語は「あ・た・し・は」と全部同じ強さで読みますが、英語は【大事な意味をもつ単語（内容語）】だけを強く長く、つなぎの言葉（機能語：I, to, the, a など）を驚くほど弱く短く発音します。",
        sentenceEn: "I want to buy a new notebook after school.",
        sentenceJa: "放課後に新しいノートを買いたいです。",
        flatWords: ["I", "want", "to", "buy", "a", "new", "notebook", "after", "school."],
        rhythmTokens: [
            { text: "I", strong: false },
            { text: "want", strong: true },
            { text: "to", strong: false },
            { text: "buy", strong: true, isTarget: true },
            { text: "a", strong: false },
            { text: "new", strong: true },
            { text: "notebook", strong: true, stressDisplay: "NOTE-book" },
            { text: "after", strong: true, stressDisplay: "AF-ter" },
            { text: "school.", strong: true },
        ],
        keywordsOnly: [
            { en: "WANT", ja: "したい" },
            { en: "BUY", ja: "買う" },
            { en: "NEW NOTE-book", ja: "新しいノート" },
            { en: "AF-ter SCHOOL", ja: "放課後" },
        ],
        takeawayJa:
            "「I」「to」「a」が消えて聞こえなくても、強い内容語だけ拾えれば「放課後に新しいノートを買いたい！」と100%意味が通じます。",
    },
    {
        id: "ex-disappearing-words",
        stepNumber: 2,
        badge: "例題 2：消える＆つながる音",
        titleJa: "「at the」「on the」「in the」は聞き取れなくて大正解！",
        whyItMattersJa:
            "ネイティブが自然なスピードで話すと、前置詞と冠詞（at the / on the / in the）はつぶれて「アッザ」「オンザ」と一瞬で通り過ぎます。ここを追いかけようとすると次の単語を聞き逃してしまいます。",
        sentenceEn: "Look at the clock on the wall.",
        sentenceJa: "壁の時計を見てください。",
        flatWords: ["Look", "at", "the", "clock", "on", "the", "wall."],
        rhythmTokens: [
            { text: "Look", strong: true },
            { text: "at the", strong: false },
            { text: "clock", strong: true, isTarget: true },
            { text: "on the", strong: false },
            { text: "wall.", strong: true },
        ],
        keywordsOnly: [
            { en: "LOOK", ja: "見て" },
            { en: "CLOCK", ja: "時計" },
            { en: "WALL", ja: "壁" },
        ],
        takeawayJa:
            "強いビートはたった3回！「LOOK — CLOCK — WALL」の3拍子に手拍子を合わせると、英語のリズムの波にスッと乗れます。",
    },
    {
        id: "ex-beat-groove",
        stepNumber: 3,
        badge: "例題 3：手拍子ビート音読",
        titleJa: "自分で強弱をつけて言えると、耳も一気に聞こえるようになる！",
        whyItMattersJa:
            "脳は「自分が発音できるリズム」しかうまく聞き取れません。小さい文字（There is a / on the）をボソッと小さく流し、大きい文字（RED / AP-ple / TA-ble）でポンッと手拍子しながら声に出してみましょう。",
        sentenceEn: "There is a red apple on the table.",
        sentenceJa: "テーブルの上に赤いりんごがあります。",
        flatWords: ["There", "is", "a", "red", "apple", "on", "the", "table."],
        rhythmTokens: [
            { text: "There is a", strong: false },
            { text: "red", strong: true },
            { text: "apple", strong: true, stressDisplay: "AP-ple", isTarget: true },
            { text: "on the", strong: false },
            { text: "table.", strong: true, stressDisplay: "TA-ble." },
        ],
        keywordsOnly: [
            { en: "RED", ja: "赤い" },
            { en: "AP-ple", ja: "りんご" },
            { en: "TA-ble", ja: "テーブル" },
        ],
        takeawayJa:
            "「ゼアリザ RED AP-ple オンザ TA-ble」のように強弱のメリハリをつけて2〜3回音読するだけで、英語が「速い雑音」から「リズムのある言葉」に変わります！",
    },
    {
        id: "ex-negative-wh",
        stepNumber: 4,
        badge: "例題 4：否定と疑問詞",
        titleJa: "意味をガラッと変える「Don't / Not / Where」は強く響く！",
        whyItMattersJa:
            "短い単語でも、話の意味を180度変える否定語（not / don't / can't）や、質問の核になる疑問詞（What / Where / When / Why）はしっかり強く発音されます。",
        sentenceEn: "Don't forget your ticket at the station!",
        sentenceJa: "駅で切符を忘れないでね！",
        flatWords: ["Don't", "forget", "your", "ticket", "at", "the", "station!"],
        rhythmTokens: [
            { text: "Don't", strong: true },
            { text: "forget", strong: true, stressDisplay: "for-GET" },
            { text: "your", strong: false },
            { text: "ticket", strong: true, stressDisplay: "TICK-et", isTarget: true },
            { text: "at the", strong: false },
            { text: "station!", strong: true, stressDisplay: "STA-tion!" },
        ],
        keywordsOnly: [
            { en: "DON'T", ja: "〜しないで" },
            { en: "for-GET", ja: "忘れる" },
            { en: "TICK-et", ja: "切符" },
            { en: "STA-tion", ja: "駅" },
        ],
        takeawayJa:
            "「your」や「at the」は弱く消え、大事な「DON'T・for-GET・TICK-et・STA-tion」の4ビートがくっきり浮かび上がります。",
    },
    {
        id: "ex-jhs2-long-sentence",
        stepNumber: 5,
        badge: "例題 5：中2の長い文のコツ",
        titleJa: "文が長くなっても同じ！強いビートを順番につなげて理解しよう",
        whyItMattersJa:
            "中学2年生になると助動詞（had better / should）や接続詞（because / while）で文が長くなりますが、聞くコツはまったく同じ。後ろから訳さず、強いビートの順にイメージを足していこう！",
        sentenceEn: "You had better wear a warm jacket tonight.",
        sentenceJa: "今夜は暖かいジャケットを着たほうがよいですよ。",
        flatWords: ["You", "had", "better", "wear", "a", "warm", "jacket", "tonight."],
        rhythmTokens: [
            { text: "You had", strong: false },
            { text: "better", strong: true, stressDisplay: "BET-ter", isTarget: true },
            { text: "wear", strong: true },
            { text: "a", strong: false },
            { text: "warm", strong: true },
            { text: "jacket", strong: true, stressDisplay: "JACK-et" },
            { text: "tonight.", strong: true, stressDisplay: "to-NIGHT." },
        ],
        keywordsOnly: [
            { en: "BET-ter", ja: "したほうがよい" },
            { en: "WEAR", ja: "着る" },
            { en: "WARM JACK-et", ja: "暖かいジャケット" },
            { en: "to-NIGHT", ja: "今夜" },
        ],
        takeawayJa:
            "「You had」と「a」は一瞬で通り過ぎ、「BET-ter → WEAR → WARM → JACK-et → to-NIGHT」の順に映像が浮かべば長い英文も怖くありません！",
    },
];

export interface ListeningProgressStore {
    completedExamples: string[];
    totalPracticed: number;
    totalCorrect: number;
    history: Array<{
        date: string;
        mode: "keyword_catch" | "meaning_catch";
        score: number;
        total: number;
    }>;
}

const LISTENING_STORAGE_KEY = "step_english_listening_progress_v1";

export function loadListeningProgress(): ListeningProgressStore {
    if (typeof window === "undefined") {
        return {
            completedExamples: [],
            totalPracticed: 0,
            totalCorrect: 0,
            history: [],
        };
    }
    try {
        const raw = window.localStorage.getItem(LISTENING_STORAGE_KEY);
        if (!raw) {
            return {
                completedExamples: [],
                totalPracticed: 0,
                totalCorrect: 0,
                history: [],
            };
        }
        const parsed = JSON.parse(raw) as Partial<ListeningProgressStore>;
        return {
            completedExamples: parsed.completedExamples ?? [],
            totalPracticed: parsed.totalPracticed ?? 0,
            totalCorrect: parsed.totalCorrect ?? 0,
            history: parsed.history ?? [],
        };
    } catch {
        return {
            completedExamples: [],
            totalPracticed: 0,
            totalCorrect: 0,
            history: [],
        };
    }
}

export function saveListeningProgress(store: ListeningProgressStore): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.setItem(LISTENING_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
        console.error("Failed to save listening progress:", e);
    }
}
