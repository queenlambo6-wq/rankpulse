import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { crawlWebsiteForAudit } from "@/lib/crawler";
import { generateLiveBacklinkAndGapIntel, resolveGeminiApiKey } from "@/lib/geminiSeo";
import { resolveProviderCredentials } from "@/lib/seoProviders";
import { discoverAndVerifyRealBacklinks } from "@/lib/backlinkVerifier";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const rawDomain = String(body?.domain || "").trim();
    if (!rawDomain) {
      return NextResponse.json({ error: "Please enter a domain to inspect." }, { status: 400 });
    }

    const cleanDomain = rawDomain
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .toLowerCase();

    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));
    const creds = resolveProviderCredentials(req.headers);

    // Run real backlink discovery & live HTML verification in parallel with crawl + keyword gaps
    const [realBacklinksRes, crawlRes] = await Promise.all([
      discoverAndVerifyRealBacklinks({ domain: cleanDomain, creds }),
      crawlWebsiteForAudit(cleanDomain, { maxPages: 1 }).catch(() => null),
    ]);

    let keywordGaps: Array<{
      keyword: string;
      competitorDomain: string;
      competitorPos: number;
      yourPos: string;
      volume: number;
      kd: number;
    }> = [];

    if (apiKey) {
      try {
        const snap = crawlRes?.snapshot;
        const context = snap
          ? `Title: ${snap.title} | Description: ${snap.metaDescription}`
          : `Domain: ${cleanDomain}`;
        const aiGap = await generateLiveBacklinkAndGapIntel({
          domain: cleanDomain,
          context,
          apiKey,
        });
        keywordGaps = aiGap.keywordGaps || [];
      } catch {
        // Keep real verified backlinks even if Gemini keyword gap hits transient limit
      }
    }

    metric("seo.backlinks.analyzed", 1, { outcome: "success" });
    return NextResponse.json({
      domain: cleanDomain,
      accuracyTier: realBacklinksRes.accuracyTier,
      verifiedCount: realBacklinksRes.backlinks.filter((b) => b.verified).length,
      referringBacklinks: realBacklinksRes.backlinks,
      anchorDistribution: realBacklinksRes.anchorDistribution,
      keywordGaps,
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
