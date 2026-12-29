import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { normalizeTargetUrl } from "@/lib/crawler";
import { httpRequest } from "@/lib/httpClient";

function extractHref(tag: string): string {
  const m = tag.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => ({}));
    const rawUrl = String(body?.url || "").trim();
    const target = normalizeTargetUrl(rawUrl);

    const pageRes = await httpRequest(target.toString(), {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; RankPulseLinkBot/1.0)",
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
      timeoutMs: 12000,
      maxBytes: 600_000,
    });

    const finalParsed = new URL(pageRes.finalUrl);
    const anchors = pageRes.body.match(/<a\b[^>]*>/gi) || [];
    const discovered: Array<{ url: string; type: "internal" | "external" }> = [];
    const seen = new Set<string>();

    for (const a of anchors) {
      const href = extractHref(a);
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:")
      ) {
        continue;
      }
      try {
        const resolved = new URL(href, finalParsed.toString());
        if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
        resolved.hash = "";
        const str = resolved.toString();
        if (seen.has(str)) continue;
        seen.add(str);
        discovered.push({
          url: str,
          type: resolved.hostname === finalParsed.hostname ? "internal" : "external",
        });
      } catch {
        // skip invalid URLs
      }
    }

    const toCheck = discovered.slice(0, 18);
    const checked = await Promise.all(
      toCheck.map(async (item) => {
        try {
          let r = await httpRequest(item.url, {
            method: "HEAD",
            headers: { "User-Agent": "Mozilla/5.0 (compatible; RankPulseLinkBot/1.0)" },
            timeoutMs: 5500,
            maxBytes: 8192,
          });
          if (r.status === 405 || r.status === 403) {
            r = await httpRequest(item.url, {
              method: "GET",
              headers: { "User-Agent": "Mozilla/5.0 (compatible; RankPulseLinkBot/1.0)" },
              timeoutMs: 5500,
              maxBytes: 16384,
            });
          }
          return {
            url: item.url,
            type: item.type,
            status: r.status,
            latencyMs: r.elapsedMs,
            broken: r.status >= 400 || r.status === 0,
          };
        } catch {
          return {
            url: item.url,
            type: item.type,
            status: 0,
            latencyMs: 0,
            broken: true,
          };
        }
      })
    );

    const interestingHeaders = {
      server: pageRes.headers["server"] || "hidden",
      contentType: pageRes.headers["content-type"] || "unknown",
      cacheControl: pageRes.headers["cache-control"] || "not set",
      xRobotsTag: pageRes.headers["x-robots-tag"] || "not set",
      hsts: pageRes.headers["strict-transport-security"] ? "Enabled" : "Not set",
      contentEncoding: pageRes.headers["content-encoding"] || "none",
    };

    // URL SEO structure score
    const urlPath = finalParsed.pathname || "/";
    const urlChecks = [
      { label: "Uses HTTPS protocol", passed: finalParsed.protocol === "https:" },
      { label: "URL length under 100 chars", passed: pageRes.finalUrl.length <= 100 },
      { label: "No uppercase characters in path", passed: urlPath === urlPath.toLowerCase() },
      { label: "No underscores in path (uses hyphens)", passed: !urlPath.includes("_") },
      { label: "No excessive query parameters", passed: [...finalParsed.searchParams.keys()].length <= 2 },
    ];
    const urlScore = Math.round(
      (urlChecks.filter((c) => c.passed).length / urlChecks.length) * 100
    );

    metric("seo.links.checked", 1, { outcome: "success" });
    return NextResponse.json({
      targetUrl: target.toString(),
      finalUrl: pageRes.finalUrl,
      statusCode: pageRes.status,
      responseTimeMs: pageRes.elapsedMs,
      redirectHops: pageRes.redirectHops,
      headers: interestingHeaders,
      urlScore,
      urlChecks,
      totalDiscovered: discovered.length,
      checkedCount: checked.length,
      brokenCount: checked.filter((c) => c.broken).length,
      links: checked,
    });
  } catch (err) {
    metric("seo.links.checked", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to scan links and headers." },
      { status: 422 }
    );
  } finally {
    metric("seo.links.duration_ms", Math.round(performance.now() - startedAt));
  }
}
