import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { generateLiveRankCheck, resolveGeminiApiKey } from "@/lib/geminiSeo";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const keyword = String(body?.keyword || "").trim();
    const domain = String(body?.domain || "").trim();
    if (!keyword || !domain) {
      return NextResponse.json(
        { error: "Both keyword and domain are required." },
        { status: 400 }
      );
    }

    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY in environment variables or Settings." },
        { status: 400 }
      );
    }

    const result = await generateLiveRankCheck({ keyword, domain, apiKey });
    metric("seo.rank.checked", 1, { outcome: "success" });
    return NextResponse.json(result);
  } catch (err) {
    metric("seo.rank.checked", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Rank check failed." },
      { status: 500 }
    );
  } finally {
    metric("seo.rank.duration_ms", Math.round(performance.now() - startedAt));
  }
}
