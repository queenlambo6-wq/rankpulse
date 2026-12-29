import { httpRequest } from "@/lib/httpClient";
import type { KeywordIdea, SerpCompetitorRow } from "@/types/seo";

export interface ProviderCredentials {
  serperApiKey?: string;
  dataForSeoLogin?: string;
  dataForSeoPassword?: string;
  openPageRankApiKey?: string;
}

export function resolveProviderCredentials(headers: Headers): ProviderCredentials {
  return {
    serperApiKey:
      headers.get("x-serper-api-key")?.trim() || process.env.SERPER_API_KEY?.trim() || "",
    dataForSeoLogin:
      headers.get("x-dataforseo-login")?.trim() || process.env.DATAFORSEO_LOGIN?.trim() || "",
    dataForSeoPassword:
      headers.get("x-dataforseo-password")?.trim() ||
      process.env.DATAFORSEO_PASSWORD?.trim() ||
      "",
    openPageRankApiKey:
      headers.get("x-openpagerank-api-key")?.trim() ||
      process.env.OPENPAGERANK_API_KEY?.trim() ||
      "",
  };
}

export interface LiveOrganicResult {
  position: number;
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  wordCount?: number;
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tier 1: Exact Live Google SERP via Serper.dev (when SERPER_API_KEY is configured).
 */
export async function fetchSerperGoogleSerp(params: {
  keyword: string;
  country: string;
  apiKey: string;
}): Promise<{
  results: LiveOrganicResult[];
  serpFeatures: string[];
  relatedSearches: string[];
} | null> {
  try {
    const res = await httpRequest("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": params.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: params.keyword,
        gl: params.country.toLowerCase(),
        num: 10,
      }),
      timeoutMs: 12000,
    });
    if (!res.ok) return null;
    const json = JSON.parse(res.body);
    const organic = Array.isArray(json?.organic) ? json.organic : [];

    const results: LiveOrganicResult[] = organic.slice(0, 10).map(
      (item: { position?: number; title?: string; link?: string; snippet?: string }, idx: number) => {
        const link = String(item.link || "");
        let domain = "unknown";
        try {
          domain = new URL(link).hostname.replace(/^www\./i, "");
        } catch {
          // ignore
        }
        return {
          position: Number(item.position) || idx + 1,
          title: String(item.title || domain),
          url: link,
          domain,
          snippet: item.snippet ? String(item.snippet) : undefined,
        };
      }
    );

    const serpFeatures: string[] = [];
    if (json?.answerBox) serpFeatures.push("Featured Snippet");
    if (Array.isArray(json?.peopleAlsoAsk) && json.peopleAlsoAsk.length > 0) {
      serpFeatures.push("People Also Ask");
    }
    if (json?.knowledgeGraph) serpFeatures.push("Knowledge Panel");
    if (Array.isArray(json?.organic) && json.organic.some((o: { sitelinks?: unknown[] }) => o.sitelinks?.length)) {
      serpFeatures.push("Sitelinks");
    }

    const relatedSearches: string[] = Array.isArray(json?.relatedSearches)
      ? json.relatedSearches.map((r: { query?: string }) => String(r.query || "")).filter(Boolean)
      : [];

    return { results, serpFeatures, relatedSearches };
  } catch {
    return null;
  }
}

/**
 * Tier 1B: Exact Google Ads Search Volume & CPC via DataForSEO (when DATAFORSEO_LOGIN/PASSWORD set).
 */
export async function fetchDataForSeoKeywordVolumes(params: {
  keywords: string[];
  country: string;
  login: string;
  password: string;
}): Promise<Map<string, { volume: number; cpc: number; competition: number; trend: number[] }> | null> {
  try {
    const locationMap: Record<string, number> = {
      US: 2840,
      UK: 2826,
      CA: 2124,
      DE: 2276,
      IN: 2356,
    };
    const authToken = Buffer.from(`${params.login}:${params.password}`).toString("base64");
    const res = await httpRequest(
      "https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          {
            keywords: params.keywords.slice(0, 30),
            location_code: locationMap[params.country.toUpperCase()] || 2840,
            language_code: "en",
          },
        ]),
        timeoutMs: 15000,
      }
    );
    if (!res.ok) return null;
    const json = JSON.parse(res.body);
    const items = json?.tasks?.[0]?.result;
    if (!Array.isArray(items)) return null;

    const map = new Map<string, { volume: number; cpc: number; competition: number; trend: number[] }>();
    for (const item of items) {
      if (!item?.keyword) continue;
      const monthly = Array.isArray(item.monthly_searches)
        ? item.monthly_searches
            .slice(0, 6)
            .reverse()
            .map((m: { search_volume?: number }) => Number(m.search_volume) || 0)
        : [];
      const maxM = Math.max(...monthly, 1);
      const normTrend =
        monthly.length === 6
          ? monthly.map((v: number) => Math.max(10, Math.round((v / maxM) * 95)))
          : [40, 46, 52, 58, 64, 72];
      map.set(String(item.keyword).toLowerCase(), {
        volume: Number(item.search_volume) || 0,
        cpc: Number(Number(item.cpc || 0).toFixed(2)),
        competition: Number(Number(item.competition_index || 40) / 100),
        trend: normTrend,
      });
    }
    return map;
  } catch {
    return null;
  }
}

/**
 * Tier 2 (Free, Zero API Key): Real Live Organic SERP Scraper via DuckDuckGo HTML
 * returns actual live ranking URLs & titles (never hallucinated!).
 */
export async function fetchLiveFreeOrganicSerp(keyword: string): Promise<LiveOrganicResult[]> {
  try {
    const res = await httpRequest(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(keyword)}`,
      {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
        timeoutMs: 10000,
        maxBytes: 400_000,
      }
    );
    if (!res.ok) return [];

    const results: LiveOrganicResult[] = [];
    const linkRegex = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(res.body)) !== null && results.length < 10) {
      let rawHref = decodeHtmlEntities(match[1]);
      const title = decodeHtmlEntities(match[2]);

      // DuckDuckGo wraps URLs in //duckduckgo.com/l/?uddg=<encoded>
      if (rawHref.includes("uddg=")) {
        try {
          const u = new URL(rawHref.startsWith("//") ? `https:${rawHref}` : rawHref);
          const uddg = u.searchParams.get("uddg");
          if (uddg) rawHref = decodeURIComponent(uddg);
        } catch {
          // keep rawHref
        }
      }

      if (!/^https?:\/\//i.test(rawHref)) continue;
      let domain = "";
      try {
        domain = new URL(rawHref).hostname.replace(/^www\./i, "").toLowerCase();
      } catch {
        continue;
      }
      if (!domain || domain.includes("duckduckgo.com")) continue;

      results.push({
        position: results.length + 1,
        title: title || domain,
        url: rawHref,
        domain,
      });
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Crawls the real live ranking competitor URLs in parallel to measure their ACTUAL word count!
 */
export async function measureRealCompetitorWordCounts(
  rows: LiveOrganicResult[],
  maxPages = 5
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const subset = rows.slice(0, maxPages);

  await Promise.all(
    subset.map(async (row) => {
      try {
        const res = await httpRequest(row.url, {
          method: "GET",
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; RankPulseSerpCrawler/1.0)",
            Accept: "text/html",
          },
          timeoutMs: 4500,
          maxBytes: 250_000,
        });
        if (!res.ok) return;
        const plain = res.body
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        const words = plain ? plain.split(/\s+/).length : 0;
        if (words > 40) counts.set(row.url, words);
      } catch {
        // skip blocked/slow competitor pages
      }
    })
  );

  return counts;
}

export function mergeExactVolumesIntoKeywords(
  ideas: KeywordIdea[],
  exactMap: Map<string, { volume: number; cpc: number; competition: number; trend: number[] }> | null
): { keywords: KeywordIdea[]; exactApplied: boolean } {
  if (!exactMap || exactMap.size === 0) {
    return { keywords: ideas, exactApplied: false };
  }

  let matched = 0;
  const merged = ideas.map((idea) => {
    const exact = exactMap.get(idea.keyword.toLowerCase());
    if (!exact) return idea;
    matched++;
    return {
      ...idea,
      volume: exact.volume,
      cpc: exact.cpc,
      trend: exact.trend,
      source: "live" as const,
    };
  });

  return { keywords: merged, exactApplied: matched > 0 };
}

export function enrichSerpRowsWithMeasuredData(params: {
  liveRows: LiveOrganicResult[];
  aiFallbackRows: SerpCompetitorRow[];
  wordCounts: Map<string, number>;
  projectDomain?: string;
}): SerpCompetitorRow[] {
  const projHost = (params.projectDomain || "")
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .toLowerCase();

  return params.liveRows.map((row, idx) => {
    const aiRef = params.aiFallbackRows[idx];
    const measuredWords = params.wordCounts.get(row.url);
    return {
      position: idx + 1,
      title: row.title,
      url: row.url,
      domain: row.domain,
      authority: aiRef?.authority ?? Math.max(25, 76 - idx * 4),
      referringDomains: aiRef?.referringDomains ?? Math.max(40, 920 - idx * 95),
      estimatedTraffic: aiRef?.estimatedTraffic ?? Math.max(250, 9800 - idx * 1020),
      wordCount: measuredWords ?? aiRef?.wordCount ?? 1350,
      isProjectDomain: Boolean(projHost && row.domain.includes(projHost)),
    };
  });
}
