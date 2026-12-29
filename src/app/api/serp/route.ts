import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { generateLiveSerpOverview, resolveGeminiApiKey } from "@/lib/geminiSeo";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const keyword = String(body?.keyword || "").trim();
    const country = String(body?.country || "US").trim();
    const projectDomain = String(body?.projectDomain || "").trim();

    if (!keyword) {
      return NextResponse.json({ error: "Please specify a keyword to inspect." }, { status: 400 });
    }

    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY in environment variables or Settings for live SERP intelligence." },
        { status: 400 }
      );
    }

    const serp = await generateLiveSerpOverview({
      keyword,
      country,
      projectDomain,
      apiKey,
    });

    metric("seo.serp.analyzed", 1, { outcome: "success" });
    return NextResponse.json(serp);
  } catch (err) {
    metric("seo.serp.analyzed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "SERP analysis failed." },
      { status: 500 }
    );
  } finally {
    metric("seo.serp.duration_ms", Math.round(performance.now() - startedAt));
  }
}
