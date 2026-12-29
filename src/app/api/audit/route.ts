import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { crawlWebsiteForAudit } from "@/lib/crawler";
import { generateAuditExecutiveSummary, resolveGeminiApiKey } from "@/lib/geminiSeo";
import { resolveProviderCredentials } from "@/lib/seoProviders";

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const rawUrl = String(body?.url || "").trim();
    const maxPages = Number(body?.maxPages) || 8;
    if (!rawUrl) {
      return NextResponse.json({ error: "Please provide a URL to audit." }, { status: 400 });
    }

    const creds = resolveProviderCredentials(req.headers);
    const auditResult = await crawlWebsiteForAudit(rawUrl, {
      maxPages,
      openPageRankKey: creds.openPageRankApiKey,
    });
    const apiKey = resolveGeminiApiKey(req.headers.get("x-gemini-api-key"));

    if (apiKey && auditResult.snapshot) {
      try {
        const issuesSummary =
          auditResult.issues
            .slice(0, 6)
            .map((i) => `[${i.severity}] ${i.title}`)
            .join("; ") || "No major technical blockers detected.";
        auditResult.aiExecutiveSummary = await generateAuditExecutiveSummary({
          snapshot: auditResult.snapshot,
          healthScore: auditResult.healthScore,
          issuesSummary,
          apiKey,
        });
      } catch {
        // Keep real multi-page crawl results even if AI summary hits quota
      }
    }

    metric("seo.audit.completed", 1, { outcome: "success" });
    return NextResponse.json(auditResult);
  } catch (err) {
    metric("seo.audit.completed", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to crawl target website.",
      },
      { status: 422 }
    );
  } finally {
    metric("seo.audit.duration_ms", Math.round(performance.now() - startedAt));
  }
}
