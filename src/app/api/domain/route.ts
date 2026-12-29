import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { crawlWebsiteForAudit } from "@/lib/crawler";
import { generateLiveDomainProfile, resolveGeminiApiKey } from "@/lib/geminiSeo";
import { resolveProviderCredentials } from "@/lib/seoProviders";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const rawDomain = String(body?.domain || "").trim();
    if (!rawDomain) {
      return NextResponse.json({ error: "Please enter a domain name." }, { status: 400 });
    }

    const creds = resolveProviderCredentials(req.headers);
    const audit = await crawlWebsiteForAudit(rawDomain, {
      maxPages: 6,
      openPageRankKey: creds.openPageRankApiKey,
    });
    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));

    if (!apiKey) {
      return NextResponse.json(
        { error: "API key required for AI Domain & Competitor intelligence.", audit },
        { status: 400 }
      );
    }

    const snap = audit.snapshot;
    const crawlSummary = snap
      ? `Title: ${snap.title} | Description: ${snap.metaDescription} | H1: ${snap.h1Texts.join(
          " / "
        )} | Crawled Pages: ${audit.urlsAnalyzed} | Domain Age: ${
          audit.telemetry?.domainAgeYears ?? "unknown"
        } yrs | OpenPageRank: ${audit.telemetry?.openPageRank ?? "n/a"} | Internal URLs sample: ${snap.internalLinks
          .slice(0, 8)
          .join(", ")} | Schema: ${snap.schemaTypes.join(", ")}`
      : `Domain ${audit.domain} crawled with health score ${audit.healthScore}%`;

    const profile = await generateLiveDomainProfile({
      domain: audit.domain,
      crawlSummary,
      healthScore: audit.healthScore,
      urlsCrawled: audit.urlsAnalyzed,
      criticalIssues: audit.criticalCount,
      warningsCount: audit.warningCount,
      apiKey,
    });

    // If real measured Open PageRank is available, override AI authority score with measured OPR
    if (typeof audit.telemetry?.openPageRank === "number") {
      profile.authorityScore = audit.telemetry.openPageRank;
      profile.authorityDelta = "Measured OPR";
      if (profile.competitors[0]?.isYou) {
        profile.competitors[0].authority = audit.telemetry.openPageRank;
      }
    }

    metric("seo.domain.analyzed", 1, { outcome: "success" });
    return NextResponse.json({ profile, audit });
  } catch (err) {
    metric("seo.domain.analyzed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze domain." },
      { status: 422 }
    );
  } finally {
    metric("seo.domain.duration_ms", Math.round(performance.now() - startedAt));
  }
}
