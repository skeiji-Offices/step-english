import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function POST(request: Request) {
    if (process.env.NODE_ENV !== "development") {
        return NextResponse.json(
            { error: "Local export is only available in development mode." },
            { status: 403 }
        );
    }

    try {
        const body = await request.json();
        const words = Array.isArray(body?.words) ? body.words : null;
        const csv = typeof body?.csv === "string" ? body.csv : null;

        if (!words || csv === null) {
            return NextResponse.json(
                { error: "Invalid payload: expected { words: [], csv: string }" },
                { status: 400 }
            );
        }

        const dataDir = path.join(process.cwd(), "data");
        await mkdir(dataDir, { recursive: true });

        const jsonPath = path.join(dataDir, "word_master.json");
        const csvPath = path.join(dataDir, "word_master.csv");

        await writeFile(jsonPath, JSON.stringify(words, null, 2) + "\n", "utf-8");
        await writeFile(csvPath, "\uFEFF" + csv, "utf-8");

        return NextResponse.json({
            ok: true,
            count: words.length,
            files: [csvPath, jsonPath],
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
