import { NextRequest, NextResponse } from "next/server";
import { normalizeTargetUrl } from "@/lib/crawler";
import { httpRequest } from "@/lib/httpClient";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawDomain = String(body?.domain || "").trim();
    const target = normalizeTargetUrl(rawDomain);
    const origin = target.origin;

    const [robotsRes, sitemapRes] = await Promise.all([
      httpRequest(`${origin}/robots.txt`, {
        method: "GET",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; RankPulseBot/1.0)" },
        timeoutMs: 8000,
        maxBytes: 100_000,
      }).catch(() => null),
      httpRequest(`${origin}/sitemap.xml`, {
        method: "GET",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; RankPulseBot/1.0)" },
        timeoutMs: 8000,
        maxBytes: 300_000,
      }).catch(() => null),
    ]);

    const robotsText =
      robotsRes && robotsRes.ok && !/<html/i.test(robotsRes.body.slice(0, 200))
        ? robotsRes.body.trim()
        : "";

    const sitemapUrls: string[] = [];
    if (sitemapRes && sitemapRes.ok && /<(urlset|sitemapindex)\b/i.test(sitemapRes.body)) {
      const locs = [...sitemapRes.body.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)];
      for (const m of locs.slice(0, 80)) {
        const u = m[1].trim();
        if (u) sitemapUrls.push(u);
      }
    }

    return NextResponse.json({
      origin,
      robotsFound: Boolean(robotsText),
      robotsStatus: robotsRes?.status ?? 0,
      robotsTxt: robotsText,
      sitemapFound: sitemapUrls.length > 0,
      sitemapUrls,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch live robots.txt / sitemap.xml" },
      { status: 422 }
    );
  }
}
