"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, Check } from "lucide-react";

const AVATAR_EMOJIS = [
    "", // Use Google profile icon
    "🦊",
    "🐱",
    "🐶",
    "🐼",
    "🦁",
    "🐧",
    "🦉",
    "🚀",
    "⭐",
    "🔥",
];

interface HandleNameModalProps {
    isOpen: boolean;
    isFirstTime: boolean;
    currentHandleName?: string;
    currentAvatarEmoji?: string;
    googlePhotoURL?: string | null;
    onSave: (handleName: string, avatarEmoji?: string) => Promise<void>;
    onClose: () => void;
}

export default function HandleNameModal({
    isOpen,
    isFirstTime,
    currentHandleName = "",
    currentAvatarEmoji = "",
    googlePhotoURL,
    onSave,
    onClose,
}: HandleNameModalProps) {
    const [name, setName] = useState(currentHandleName);
    const [selectedEmoji, setSelectedEmoji] = useState(currentAvatarEmoji);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setName(currentHandleName);
            setSelectedEmoji(currentAvatarEmoji);
            setError(null);
        }
    }, [isOpen, currentHandleName, currentAvatarEmoji]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
            setError("ハンドルネームを入力してください。");
            return;
        }
        if (trimmed.length > 16) {
            setError("16文字以内で入力してください。");
            return;
        }

        setSaving(true);
        setError(null);
        try {
            await onSave(trimmed, selectedEmoji);
            onClose();
        } catch (err: unknown) {
            setError(
                err instanceof Error ? err.message : "保存に失敗しました。"
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                    <motion.div
                        initial={{ scale: 0.92, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.92, opacity: 0 }}
                        className="w-full max-w-md bg-gray-800 border border-gray-700 rounded-3xl p-6 shadow-2xl space-y-5 relative"
                    >
                        {!isFirstTime && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-white hover:bg-gray-700 transition"
                                aria-label="閉じる"
                            >
                                <X size={18} />
                            </button>
                        )}

                        <div className="space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-brand-orange/20 text-brand-orange border border-brand-orange/40">
                                <Sparkles size={13} />
                                {isFirstTime ? "ようこそ Step English へ！" : "プロフィール設定"}
                            </div>
                            <h2 className="text-xl font-black text-white">
                                ハンドルネームを決めよう
                            </h2>
                            <p className="text-xs text-gray-400 leading-relaxed">
                                画面には Google の本名ではなく、ここで登録したハンドルネームが表示されます（友達と競うときも安心！あとからいつでも変更できます）。
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5">
                            {/* Handle Name Input */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <label
                                        htmlFor="handle-name-input"
                                        className="font-bold text-gray-200"
                                    >
                                        ハンドルネーム
                                    </label>
                                    <span
                                        className={`font-mono ${
                                            name.trim().length > 16
                                                ? "text-rose-400"
                                                : "text-gray-400"
                                        }`}
                                    >
                                        {name.trim().length} / 16
                                    </span>
                                </div>
                                <input
                                    id="handle-name-input"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    maxLength={16}
                                    placeholder="例：ケント、ねこマスター、Sora"
                                    autoFocus
                                    className="w-full bg-gray-900 border-2 border-gray-600 focus:border-brand-orange focus:outline-none rounded-2xl px-4 py-3 text-base font-bold text-white placeholder-gray-500"
                                />
                            </div>

                            {/* Avatar Choice */}
                            <div className="space-y-2">
                                <div className="text-xs font-bold text-gray-200">
                                    アイコン（本人の写真を隠すこともできます）
                                </div>
                                <div className="grid grid-cols-6 gap-2">
                                    {AVATAR_EMOJIS.map((emoji) => {
                                        const isSelected = selectedEmoji === emoji;
                                        return (
                                            <button
                                                key={emoji || "google"}
                                                type="button"
                                                onClick={() => setSelectedEmoji(emoji)}
                                                className={`h-11 rounded-xl border-2 flex items-center justify-center transition ${
                                                    isSelected
                                                        ? "bg-brand-orange/25 border-brand-orange scale-105"
                                                        : "bg-gray-900/70 border-gray-700 hover:border-gray-500"
                                                }`}
                                                title={
                                                    emoji
                                                        ? `アバター: ${emoji}`
                                                        : "Googleアカウントのアイコン"
                                                }
                                            >
                                                {emoji ? (
                                                    <span className="text-xl">{emoji}</span>
                                                ) : googlePhotoURL ? (
                                                    <img
                                                        src={googlePhotoURL}
                                                        alt="Google"
                                                        className="w-7 h-7 rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <span className="text-[10px] font-bold text-gray-300">
                                                        標準
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {error && (
                                <p className="text-xs font-bold text-rose-400 bg-rose-950/50 border border-rose-500/40 rounded-xl px-3 py-2">
                                    {error}
                                </p>
                            )}

                            <div className="flex gap-2.5 pt-1">
                                {isFirstTime && (
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        disabled={saving}
                                        className="px-4 py-3 rounded-full bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs font-bold transition"
                                    >
                                        あとで
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={saving || !name.trim()}
                                    className="btn-primary flex-1 py-3 text-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Check size={16} />
                                    {saving ? "保存中..." : "この名前に決定！"}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
