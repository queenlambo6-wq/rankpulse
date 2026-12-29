import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { generateSeoAssistantContent, resolveGeminiApiKey } from "@/lib/geminiSeo";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const mode =
      body?.mode === "optimize" || body?.mode === "fix" || body?.mode === "onpage"
        ? body.mode
        : "brief";
    const keyword = String(body?.keyword || "").trim();
    const content = String(body?.content || "").trim();
    const issueTitle = String(body?.issueTitle || "").trim();
    const url = String(body?.url || "").trim();

    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY in Vercel environment variables or Settings to run AI SEO Assistant." },
        { status: 400 }
      );
    }

    const result = await generateSeoAssistantContent({
      mode,
      keyword,
      content,
      issueTitle,
      url,
      apiKey,
    });

    metric("seo.assistant.generated", 1, { outcome: "success", mode });
    return NextResponse.json(result);
  } catch (err) {
    metric("seo.assistant.generated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI SEO Assistant request failed." },
      { status: 500 }
    );
  } finally {
    metric("seo.assistant.duration_ms", Math.round(performance.now() - startedAt));
  }
}
