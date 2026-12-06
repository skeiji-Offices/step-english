"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { INITIAL_USER_STATS, checkDailyResets, UserStats } from "@/lib/userStats";

export interface UserData {
    uid: string;
    displayName: string;
    handleName?: string;
    avatarEmoji?: string;
    totalStudyTime: number; // seconds
    totalChores: number; // correct count
    lastLoginAt: unknown;

    // Stats
    exp: number;
    level: number;
    streakCount: number;
    lastStudyDate: string | null;
    studyCalendar: string[];
    dailyMission: UserStats["dailyMission"];
    lastMissionDate: string | null;
}

interface AuthContextType {
    user: User | null;
    userData: UserData | null;
    loading: boolean;
    error: string | null;
    login: () => Promise<void>;
    logout: () => Promise<void>;
    updateProfile: (handleName: string, avatarEmoji?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    userData: null,
    loading: true,
    error: null,
    login: async () => { },
    logout: async () => { },
    updateProfile: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);

            if (currentUser) {
                try {
                    const userRef = doc(db, "users", currentUser.uid);
                    const userSnap = await getDoc(userRef);

                    if (!userSnap.exists()) {
                        const newUserData = {
                            uid: currentUser.uid,
                            displayName: currentUser.displayName || "User",
                            photoURL: currentUser.photoURL,
                            email: currentUser.email,
                            createdAt: serverTimestamp(),
                            lastLoginAt: serverTimestamp(),
                            totalStudyTime: 0,
                            totalChores: 0,
                            ...INITIAL_USER_STATS
                        };
                        await setDoc(userRef, newUserData);
                        setUserData(newUserData as unknown as UserData);
                    } else {
                        await setDoc(userRef, {
                            lastLoginAt: serverTimestamp(),
                        }, { merge: true });

                        let data = userSnap.data();

                        // Merge migration for older accounts that lack stats
                        if (data.exp === undefined) {
                            data = { ...data, ...INITIAL_USER_STATS };
                            await setDoc(userRef, data, { merge: true });
                        }

                        // Check and reset daily logic
                        const checkedData = await checkDailyResets(
                            currentUser.uid,
                            data as unknown as UserStats
                        );

                        setUserData({ ...data, ...checkedData } as unknown as UserData);
                    }
                } catch (e: unknown) {
                    console.error("Firestore sync error:", e);
                    setError("Failed to load user data.");
                }
            } else {
                setUserData(null);
            }

            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const login = async () => {
        setError(null);
        try {
            const provider = new GoogleAuthProvider();
            await signInWithPopup(auth, provider);
        } catch (e: unknown) {
            console.error("Login Error:", e);
            setError(e instanceof Error ? e.message : "Login failed.");
        }
    };

    const logout = async () => {
        await signOut(auth);
        setUserData(null);
    };

    const updateProfile = async (rawHandleName: string, avatarEmoji?: string) => {
        if (!user) throw new Error("ログインが必要です。");

        const cleaned = rawHandleName
            .replace(/[\x00-\x1F\x7F]/g, "")
            .trim();

        if (!cleaned) {
            throw new Error("ハンドルネームを入力してください。");
        }
        if (cleaned.length > 16) {
            throw new Error("ハンドルネームは16文字以内で入力してください。");
        }

        const userRef = doc(db, "users", user.uid);
        const emojiVal = avatarEmoji?.trim() || "";

        await setDoc(
            userRef,
            {
                handleName: cleaned,
                avatarEmoji: emojiVal,
                profileUpdatedAt: serverTimestamp(),
            },
            { merge: true }
        );

        setUserData((prev) =>
            prev
                ? {
                      ...prev,
                      handleName: cleaned,
                      avatarEmoji: emojiVal,
                  }
                : prev
        );
    };

    return (
        <AuthContext.Provider
            value={{ user, userData, loading, error, login, logout, updateProfile }}
        >
            {children}
        </AuthContext.Provider>
    );
};
