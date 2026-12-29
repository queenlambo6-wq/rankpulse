import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { crawlWebsiteForAudit } from "@/lib/crawler";
import { generateLiveBacklinkAndGapIntel, resolveGeminiApiKey } from "@/lib/geminiSeo";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const rawDomain = String(body?.domain || "").trim();
    if (!rawDomain) {
      return NextResponse.json({ error: "Please enter a domain to inspect." }, { status: 400 });
    }

    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));
    if (!apiKey) {
      return NextResponse.json(
        { error: "Configure GEMINI_API_KEY in environment variables or Settings." },
        { status: 400 }
      );
    }

    const audit = await crawlWebsiteForAudit(rawDomain);
    const snap = audit.snapshot;
    const context = snap
      ? `Title: ${snap.title} | Description: ${snap.metaDescription} | External links on homepage: ${snap.externalLinks.slice(0, 8).join(", ")}`
      : `Domain: ${audit.domain}`;

    const intel = await generateLiveBacklinkAndGapIntel({
      domain: audit.domain,
      context,
      apiKey,
    });

    metric("seo.backlinks.analyzed", 1, { outcome: "success" });
    return NextResponse.json({
      domain: audit.domain,
      ...intel,
      source: "live",
    });
  } catch (err) {
    metric("seo.backlinks.analyzed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze backlinks." },
      { status: 422 }
    );
  } finally {
    metric("seo.backlinks.duration_ms", Math.round(performance.now() - startedAt));
  }
}
