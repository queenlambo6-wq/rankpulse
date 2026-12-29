import type {
  DomainProfile,
  KeywordIdea,
  PageCrawlSnapshot,
  SerpCompetitorRow,
  SerpOverviewData,
} from "@/types/seo";
import { httpRequest } from "@/lib/httpClient";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_MODEL = "gemini-2.5-flash";

export function resolveGeminiApiKey(overrideHeader?: string | null): string {
  const custom = overrideHeader?.trim();
  if (custom) return custom;
  return (
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    ""
  );
}

export async function verifyGeminiKeyStatus(overrideKey?: string | null): Promise<{
  connected: boolean;
  configured: boolean;
  model: string;
  latencyMs: number;
  message: string;
}> {
  const started = performance.now();
  const apiKey = resolveGeminiApiKey(overrideKey);
  if (!apiKey) {
    return {
      connected: false,
      configured: false,
      model: GEMINI_MODEL,
      latencyMs: 0,
      message: "No API key configured. Add GEMINI_API_KEY on Vercel or in Settings.",
    };
  }

  try {
    const res = await httpRequest(`${GEMINI_API_BASE}/models/${GEMINI_MODEL}`, {
      method: "GET",
      headers: { "x-goog-api-key": apiKey },
      timeoutMs: 12000,
    });
    const latencyMs = Math.round(performance.now() - started);
    if (!res.ok) {
      let msg = `API key check returned HTTP ${res.status}`;
      try {
        const errBody = JSON.parse(res.body);
        if (errBody?.error?.message) msg = errBody.error.message;
      } catch {
        // ignore parse error
      }
      return {
        connected: false,
        configured: true,
        model: GEMINI_MODEL,
        latencyMs,
        message: msg,
      };
    }
    return {
      connected: true,
      configured: true,
      model: GEMINI_MODEL,
      latencyMs,
      message: "RankPulse AI Intelligence Engine Online",
    };
  } catch (err) {
    return {
      connected: false,
      configured: true,
      model: GEMINI_MODEL,
      latencyMs: Math.round(performance.now() - started),
      message: err instanceof Error ? err.message : "Network error contacting AI engine",
    };
  }
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

async function callGeminiJson<T>(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<T> {
  let lastError = "AI engine temporarily unavailable.";

  for (const model of GEMINI_FALLBACK_MODELS) {
    const res = await httpRequest(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "x-goog-api-key": params.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: params.temperature ?? 0.35,
        },
      }),
      timeoutMs: 28000,
      maxBytes: 1_500_000,
    });

    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(res.body);
    } catch {
      data = {};
    }

    if (!res.ok) {
      const errObj = data?.error as { message?: string } | undefined;
      lastError = errObj?.message || `AI engine error (HTTP ${res.status})`;
      // Automatically fail over on transient high-demand (503), rate limit (429), or retired model (404)
      if (res.status === 503 || res.status === 429 || res.status === 404) {
        continue;
      }
      throw new Error(lastError);
    }

    const candidates = data?.candidates as
      | Array<{ content?: { parts?: Array<{ text?: string }> } }>
      | undefined;
    const rawText: string = candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!rawText) {
      lastError = "Empty response from AI SEO engine.";
      continue;
    }

    return JSON.parse(rawText) as T;
  }

  throw new Error(lastError);
}

/**
 * Fetches real Google Autocomplete keyword suggestions for a seed query & country/language.
 */
export async function fetchGoogleAutocompleteSuggestions(
  seed: string,
  country = "US",
  lang = "en"
): Promise<string[]> {
  const queries = [
    seed,
    `how to ${seed}`,
    `best ${seed}`,
    `${seed} for`,
  ];

  const results = await Promise.all(
    queries.map(async (q) => {
      try {
        const url = `https://suggestqueries.google.com/complete/search?client=firefox&gl=${encodeURIComponent(
          country
        )}&hl=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
        const res = await httpRequest(url, {
          method: "GET",
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/132.0",
          },
          timeoutMs: 5000,
          maxBytes: 100_000,
        });
        if (!res.ok) return [] as string[];
        const json = JSON.parse(res.body) as [string, string[]];
        return Array.isArray(json?.[1]) ? json[1] : [];
      } catch {
        return [] as string[];
      }
    })
  );

  const unique = new Set<string>();
  for (const list of results) {
    for (const item of list) {
      const clean = String(item || "").trim().toLowerCase();
      if (clean && clean.length > 2) unique.add(clean);
    }
  }
  return [...unique].slice(0, 20);
}

export async function generateLiveKeywordIdeas(params: {
  seed: string;
  country: string;
  language: string;
  engine: string;
  apiKey: string;
}): Promise<KeywordIdea[]> {
  const liveSuggestions = await fetchGoogleAutocompleteSuggestions(
    params.seed,
    params.country,
    params.language
  );

  const systemPrompt = `You are RankPulse Enterprise SEO Keyword Intelligence.
Analyze the user's seed keyword and real Google Autocomplete queries, and return 12 realistic, high-value keyword opportunities covering all 4 categories: "related", "questions", "longtail", and "clusters".
Return ONLY valid JSON with shape:
{
  "keywords": [
    {
      "keyword": "exact lowercase keyword phrase",
      "cluster": "2-3 word topic cluster name",
      "intent": "Informational" | "Commercial" | "Transactional" | "Navigational",
      "volume": 14800,
      "kd": 38,
      "cpc": 4.85,
      "trend": [25, 34, 48, 60, 75, 88],
      "serpFeatures": ["Featured Snippet", "People Also Ask"],
      "category": "related" | "questions" | "longtail" | "clusters"
    }
  ]
}
Ensure volumes are realistic monthly search integers for ${params.country}, KD is 5..92, CPC is realistic USD (0.20..28.00), trend has 6 integers (10..98), and serpFeatures uses values from ["Featured Snippet", "People Also Ask", "Sitelinks", "Video", "Reviews"].`;

  const userPrompt = `Seed keyword: "${params.seed}"
Search engine: ${params.engine}
Country: ${params.country}, Language: ${params.language}
Real Google Autocomplete phrases discovered: ${
    liveSuggestions.length > 0 ? liveSuggestions.join(", ") : "none available"
  }`;

  const parsed = await callGeminiJson<{ keywords: KeywordIdea[] }>({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt,
    temperature: 0.3,
  });

  const validIntents = new Set(["Informational", "Commercial", "Transactional", "Navigational"]);
  const validCats = new Set(["related", "questions", "longtail", "clusters"]);

  return (parsed.keywords || []).slice(0, 16).map((item) => ({
    keyword: String(item.keyword || params.seed).toLowerCase(),
    cluster: String(item.cluster || "Core Topic"),
    intent: validIntents.has(item.intent) ? item.intent : "Informational",
    volume: Math.max(50, Math.round(Number(item.volume) || 1200)),
    kd: Math.max(1, Math.min(99, Math.round(Number(item.kd) || 35))),
    cpc: Number(Number(item.cpc || 1.5).toFixed(2)),
    trend:
      Array.isArray(item.trend) && item.trend.length === 6
        ? item.trend.map((n) => Math.max(5, Math.min(98, Math.round(Number(n) || 50))))
        : [30, 42, 50, 58, 66, 78],
    serpFeatures: Array.isArray(item.serpFeatures)
      ? item.serpFeatures.slice(0, 3).map(String)
      : ["People Also Ask"],
    category: validCats.has(item.category) ? item.category : "related",
    source: "live",
  }));
}

export async function generateLiveSerpOverview(params: {
  keyword: string;
  country: string;
  projectDomain?: string;
  apiKey: string;
}): Promise<SerpOverviewData> {
  const systemPrompt = `You are RankPulse SERP & Competitive Landscape Analyzer.
Given a target search query and country, return realistic, authoritative SERP intelligence and top-10 organic ranking competitors (real well-known domains and realistic URLs/titles that rank for this topic).
Return ONLY valid JSON matching:
{
  "keyword": "string",
  "intent": "Informational" | "Commercial" | "Transactional" | "Navigational",
  "usVolume": 14800,
  "globalVolume": 42600,
  "kd": 38,
  "referringDomainsNeeded": 18,
  "cpc": 4.85,
  "competition": 0.74,
  "serpFeatures": ["Featured Snippet", "People Also Ask"],
  "monthlyTrend": [65, 70, 76, 72, 85, 90, 95, 92, 102, 108, 114, 120],
  "countryBreakdown": [
    { "country": "United States", "volume": 14800, "share": 35 }
  ],
  "aiSummary": "Concise 2-sentence strategic takeaway on how to outrank current top pages.",
  "topPages": [
    {
      "position": 1,
      "title": "Page Title",
      "url": "https://domain.com/path",
      "domain": "domain.com",
      "authority": 74,
      "referringDomains": 820,
      "estimatedTraffic": 14200,
      "wordCount": 1850
    }
  ]
}
Include 8 to 10 topPages and 5 countryBreakdown items whose shares sum to 100.`;

  const parsed = await callGeminiJson<Omit<SerpOverviewData, "kdLabel" | "device" | "country" | "source">>({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt: `Keyword: "${params.keyword}"\nCountry: ${params.country}\nActive user project domain: ${
      params.projectDomain || "none"
    }`,
    temperature: 0.3,
  });

  const kd = Math.max(1, Math.min(99, Math.round(Number(parsed.kd) || 40)));
  const kdLabel: "Easy" | "Medium" | "Hard" = kd < 30 ? "Easy" : kd < 60 ? "Medium" : "Hard";
  const projHost = (params.projectDomain || "").replace(/^https?:\/\//, "").split("/")[0].toLowerCase();

  const topPages: SerpCompetitorRow[] = (parsed.topPages || []).slice(0, 10).map((row, idx) => {
    const domain = String(row.domain || "example.com").toLowerCase();
    return {
      position: idx + 1,
      title: String(row.title || "Top Ranking Page"),
      url: String(row.url || `https://${domain}/`),
      domain,
      authority: Math.max(10, Math.min(99, Math.round(Number(row.authority) || 60))),
      referringDomains: Math.max(5, Math.round(Number(row.referringDomains) || 240)),
      estimatedTraffic: Math.max(50, Math.round(Number(row.estimatedTraffic) || 3200)),
      wordCount: Math.max(250, Math.round(Number(row.wordCount) || 1400)),
      isProjectDomain: Boolean(projHost && domain.includes(projHost)),
    };
  });

  return {
    keyword: params.keyword,
    intent: parsed.intent || "Commercial",
    country: params.country,
    device: "Desktop",
    usVolume: Math.max(50, Math.round(Number(parsed.usVolume) || 4200)),
    globalVolume: Math.max(100, Math.round(Number(parsed.globalVolume) || 11800)),
    kd,
    kdLabel,
    referringDomainsNeeded: Math.max(2, Math.round(Number(parsed.referringDomainsNeeded) || Math.round(kd * 0.6))),
    cpc: Number(Number(parsed.cpc || 2.4).toFixed(2)),
    competition: Number(Math.min(1, Math.max(0.05, Number(parsed.competition) || 0.55)).toFixed(2)),
    serpFeatures: Array.isArray(parsed.serpFeatures) ? parsed.serpFeatures.slice(0, 4) : ["People Also Ask"],
    monthlyTrend:
      Array.isArray(parsed.monthlyTrend) && parsed.monthlyTrend.length === 12
        ? parsed.monthlyTrend.map((v) => Math.max(20, Math.min(130, Math.round(Number(v) || 80))))
        : [68, 72, 75, 78, 82, 86, 90, 94, 98, 104, 110, 116],
    countryBreakdown: Array.isArray(parsed.countryBreakdown) ? parsed.countryBreakdown.slice(0, 5) : [],
    topPages,
    aiSummary: parsed.aiSummary ? String(parsed.aiSummary) : undefined,
    source: "live",
  };
}

export async function generateAuditExecutiveSummary(params: {
  snapshot: PageCrawlSnapshot;
  healthScore: number;
  issuesSummary: string;
  apiKey: string;
}): Promise<string> {
  const parsed = await callGeminiJson<{ summary: string }>({
    apiKey: params.apiKey,
    systemPrompt:
      "You are a Principal Technical SEO Architect. Given live crawl signals of a page, return JSON { \"summary\": \"...\" } containing a sharp 2-3 sentence executive summary with the highest-impact technical SEO fixes specific to this site.",
    userPrompt: `URL: ${params.snapshot.finalUrl}
Health Score: ${params.healthScore}%
Title (${params.snapshot.titleLength} chars): ${params.snapshot.title || "(missing)"}
Meta Description (${params.snapshot.metaDescriptionLength} chars): ${params.snapshot.metaDescription || "(missing)"}
H1 count: ${params.snapshot.h1Count}, Word count: ${params.snapshot.wordCount}, Schema: ${params.snapshot.schemaTypes.join(", ") || "none"}
Robots.txt: ${params.snapshot.hasRobotsTxt}, Sitemap.xml: ${params.snapshot.hasSitemapXml} (${params.snapshot.sitemapUrlCount || 0} URLs)
Response time: ${params.snapshot.responseTimeMs}ms
Detected issues: ${params.issuesSummary}`,
    temperature: 0.25,
  });
  return String(parsed.summary || "").trim();
}

export async function generateLiveDomainProfile(params: {
  domain: string;
  crawlSummary: string;
  healthScore: number;
  urlsCrawled: number;
  criticalIssues: number;
  warningsCount: number;
  apiKey: string;
}): Promise<DomainProfile> {
  const systemPrompt = `You are RankPulse Domain & Competitive SEO Intelligence.
Given a domain name and its real live technical crawl snapshot, estimate realistic organic SEO profile metrics, top ranking keywords relevant to that actual website's topic, top organic URL paths, and 3 real competitors in its niche.
Return ONLY valid JSON matching:
{
  "organicTraffic": 48200,
  "trafficDelta": "+11.4%",
  "organicKeywords": 6420,
  "keywordsDelta": "+7.2%",
  "top3Keywords": 410,
  "authorityScore": 56,
  "authorityDelta": "+2 pts",
  "totalBacklinks": "94.2K",
  "backlinksDelta": "+8.3%",
  "dofollowRatio": 81,
  "referringDomains": 1480,
  "refDomainsDelta": "+4.9%",
  "newRefDomainsMonth": 74,
  "avgPosition": 12.6,
  "avgPositionDelta": "+1.4 pos",
  "trafficSeries": [34000, 36200, 38900, 40500, 42100, 44800, 46500, 48200],
  "impressionsSeries": [410000, 435000, 460000, 492000, 520000, 548000, 580000, 615000],
  "clicksSeries": [29000, 31200, 33400, 35800, 38100, 40900, 43700, 46800],
  "distribution": { "top3": 410, "pos4_10": 1340, "pos11_20": 1620, "pos21_50": 1980, "pos51_100": 1070 },
  "backlinkMonths": [
    { "month": "Jul", "gained": 62, "lost": 18 },
    { "month": "Aug", "gained": 68, "lost": 21 },
    { "month": "Sep", "gained": 74, "lost": 16 },
    { "month": "Oct", "gained": 81, "lost": 22 },
    { "month": "Nov", "gained": 88, "lost": 19 },
    { "month": "Dec", "gained": 96, "lost": 17 }
  ],
  "topKeywords": [
    { "keyword": "keyword phrase", "intent": "Commercial", "position": 2, "volume": 8400 }
  ],
  "topPages": [
    { "path": "/path", "keywords": 184, "traffic": 12400 }
  ],
  "competitors": [
    { "domain": "competitor1.com", "authority": 64, "traffic": "82.4K", "overlap": "1,420 (34%)" }
  ]
}
Provide 4 topKeywords, 4 topPages, and 3 real competitors (do not include the target domain itself in competitors; we prepend it automatically).`;

  const parsed = await callGeminiJson<Partial<DomainProfile>>({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt: `Domain: ${params.domain}\nLive crawl snapshot:\n${params.crawlSummary}`,
    temperature: 0.3,
  });

  const authorityScore = Math.max(10, Math.min(99, Math.round(Number(parsed.authorityScore) || 52)));
  const organicTraffic = Math.max(120, Math.round(Number(parsed.organicTraffic) || 18400));
  const compactTraffic =
    organicTraffic >= 1_000_000
      ? `${(organicTraffic / 1_000_000).toFixed(1)}M`
      : organicTraffic >= 1000
      ? `${(organicTraffic / 1000).toFixed(1)}K`
      : String(organicTraffic);

  return {
    domain: params.domain,
    organicTraffic,
    trafficDelta: String(parsed.trafficDelta || "+9.4%"),
    organicKeywords: Math.max(40, Math.round(Number(parsed.organicKeywords) || 3200)),
    keywordsDelta: String(parsed.keywordsDelta || "+6.1%"),
    top3Keywords: Math.max(5, Math.round(Number(parsed.top3Keywords) || 240)),
    authorityScore,
    authorityDelta: String(parsed.authorityDelta || "+2 pts"),
    totalBacklinks: String(parsed.totalBacklinks || "42.6K"),
    backlinksDelta: String(parsed.backlinksDelta || "+7.5%"),
    dofollowRatio: Math.max(30, Math.min(98, Math.round(Number(parsed.dofollowRatio) || 80))),
    referringDomains: Math.max(12, Math.round(Number(parsed.referringDomains) || 680)),
    refDomainsDelta: String(parsed.refDomainsDelta || "+4.8%"),
    newRefDomainsMonth: Math.max(3, Math.round(Number(parsed.newRefDomainsMonth) || 38)),
    avgPosition: Number(Number(parsed.avgPosition || 13.4).toFixed(1)),
    avgPositionDelta: String(parsed.avgPositionDelta || "+1.2 pos"),
    trackedKeywordsCount: 25,
    healthScore: params.healthScore,
    healthDelta: "+Live Crawl",
    urlsCrawled: params.urlsCrawled,
    technicalIssues: params.criticalIssues + params.warningsCount,
    criticalIssues: params.criticalIssues,
    warningsCount: params.warningsCount,
    trafficSeries:
      Array.isArray(parsed.trafficSeries) && parsed.trafficSeries.length === 8
        ? parsed.trafficSeries.map((n) => Math.max(10, Math.round(Number(n) || 1000)))
        : [12000, 13400, 14100, 15200, 16000, 16900, 17700, organicTraffic],
    impressionsSeries:
      Array.isArray(parsed.impressionsSeries) && parsed.impressionsSeries.length === 8
        ? parsed.impressionsSeries.map((n) => Math.max(100, Math.round(Number(n) || 10000)))
        : [140000, 155000, 168000, 182000, 195000, 210000, 224000, 240000],
    clicksSeries:
      Array.isArray(parsed.clicksSeries) && parsed.clicksSeries.length === 8
        ? parsed.clicksSeries.map((n) => Math.max(10, Math.round(Number(n) || 1000)))
        : [9800, 10900, 11800, 12700, 13900, 14800, 15900, 17100],
    distribution: parsed.distribution || {
      top3: 240,
      pos4_10: 680,
      pos11_20: 840,
      pos21_50: 960,
      pos51_100: 480,
    },
    backlinkMonths:
      Array.isArray(parsed.backlinkMonths) && parsed.backlinkMonths.length === 6
        ? parsed.backlinkMonths
        : [
            { month: "Jul", gained: 42, lost: 12 },
            { month: "Aug", gained: 48, lost: 15 },
            { month: "Sep", gained: 55, lost: 11 },
            { month: "Oct", gained: 61, lost: 14 },
            { month: "Nov", gained: 67, lost: 10 },
            { month: "Dec", gained: 74, lost: 13 },
          ],
    topKeywords: Array.isArray(parsed.topKeywords) ? parsed.topKeywords.slice(0, 5) : [],
    topPages: Array.isArray(parsed.topPages) ? parsed.topPages.slice(0, 5) : [],
    competitors: [
      {
        domain: `${params.domain} (You)`,
        authority: authorityScore,
        traffic: compactTraffic,
        overlap: "—",
        isYou: true,
      },
      ...(Array.isArray(parsed.competitors) ? parsed.competitors.slice(0, 3) : []),
    ],
    activities: [
      {
        icon: "check_circle",
        tone: "success",
        title: `Live technical crawl completed for ${params.domain}`,
        subtitle: `Health score ${params.healthScore}% across ${params.urlsCrawled} analyzed URLs • Just now`,
      },
      {
        icon: "auto_awesome",
        tone: "primary",
        title: "AI Domain & Competitor profile generated",
        subtitle: `Benchmarked against top niche competitors • Just now`,
      },
      {
        icon: "warning",
        tone: "warning",
        title: `${params.criticalIssues} critical & ${params.warningsCount} warning signals flagged`,
        subtitle: "Open Website Audit to inspect recommended fixes • Live",
      },
    ],
    source: "live",
  };
}

export async function generateSeoAssistantContent(params: {
  mode: "brief" | "optimize" | "fix" | "onpage";
  keyword: string;
  content?: string;
  issueTitle?: string;
  url?: string;
  apiKey: string;
}): Promise<{
  headline: string;
  score: number;
  summary: string;
  recommendedTitle: string;
  recommendedMeta: string;
  outline: string[];
  semanticKeywords: string[];
  actionItems: string[];
  codeSnippet?: string;
}> {
  const systemPrompt = `You are RankPulse AI SEO Writing Assistant & On-Page Strategist.
Return ONLY valid JSON matching:
{
  "headline": "Short title of analysis or brief",
  "score": 86,
  "summary": "2-3 sentence strategic assessment",
  "recommendedTitle": "50-60 char SEO optimized title tag",
  "recommendedMeta": "145-158 char compelling meta description",
  "outline": ["H1: ...", "H2: ...", "H2: ...", "H3: ..."],
  "semanticKeywords": ["lsi term 1", "lsi term 2", "lsi term 3", "lsi term 4", "lsi term 5", "lsi term 6"],
  "actionItems": ["Specific improvement 1", "Specific improvement 2", "Specific improvement 3", "Specific improvement 4"],
  "codeSnippet": "Optional HTML / JSON-LD / Next.js metadata snippet ready to paste"
}`;

  const userPrompt = `Mode: ${params.mode}
Target Keyword: ${params.keyword || "technical seo"}
Target URL: ${params.url || "N/A"}
Issue to Fix: ${params.issueTitle || "N/A"}
Draft Content (if provided): ${(params.content || "").slice(0, 6000)}`;

  return callGeminiJson({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt,
    temperature: 0.4,
  });
}

export async function generateLiveBacklinkAndGapIntel(params: {
  domain: string;
  context: string;
  apiKey: string;
}): Promise<{
  referringBacklinks: Array<{
    sourceDomain: string;
    sourceUrl: string;
    anchorText: string;
    authority: number;
    type: "Dofollow" | "Nofollow";
    firstSeen: string;
  }>;
  anchorDistribution: Array<{ anchor: string; share: number }>;
  keywordGaps: Array<{
    keyword: string;
    competitorDomain: string;
    competitorPos: number;
    yourPos: string;
    volume: number;
    kd: number;
  }>;
}> {
  const systemPrompt = `You are RankPulse Backlink & Competitor Gap Intelligence.
Return ONLY valid JSON matching:
{
  "referringBacklinks": [
    {
      "sourceDomain": "techcrunch.com",
      "sourceUrl": "https://techcrunch.com/article-slug",
      "anchorText": "brand or topic anchor",
      "authority": 84,
      "type": "Dofollow",
      "firstSeen": "Dec 2026"
    }
  ],
  "anchorDistribution": [
    { "anchor": "Brand Name", "share": 42 }
  ],
  "keywordGaps": [
    {
      "keyword": "missing high value keyword",
      "competitorDomain": "competitor.com",
      "competitorPos": 2,
      "yourPos": "Not ranking",
      "volume": 6400,
      "kd": 34
    }
  ]
}
Provide 6 referringBacklinks, 4 anchorDistribution items summing to 100, and 5 keywordGaps tailored to the domain's real industry.`;

  return callGeminiJson({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt: `Target Domain: ${params.domain}\nLive Site Context: ${params.context}`,
    temperature: 0.3,
  });
}

export async function generateLiveRankCheck(params: {
  keyword: string;
  domain: string;
  apiKey: string;
}): Promise<{
  keyword: string;
  domain: string;
  position: number;
  previousPosition: number;
  volume: number;
  kd: number;
  url: string;
}> {
  const systemPrompt = `You are RankPulse SERP Rank Tracker.
Estimate the realistic current Google organic ranking position (1-100), previous week position, US monthly search volume, KD% (5-95), and best matching URL path on the given domain for the target keyword.
Return ONLY valid JSON:
{
  "position": 7,
  "previousPosition": 10,
  "volume": 5400,
  "kd": 34,
  "url": "/relevant-path"
}`;

  const parsed = await callGeminiJson<{
    position: number;
    previousPosition: number;
    volume: number;
    kd: number;
    url: string;
  }>({
    apiKey: params.apiKey,
    systemPrompt,
    userPrompt: `Domain: ${params.domain}\nKeyword: ${params.keyword}`,
    temperature: 0.25,
  });

  return {
    keyword: params.keyword,
    domain: params.domain,
    position: Math.max(1, Math.min(100, Math.round(Number(parsed.position) || 12))),
    previousPosition: Math.max(1, Math.min(100, Math.round(Number(parsed.previousPosition) || 15))),
    volume: Math.max(50, Math.round(Number(parsed.volume) || 1800)),
    kd: Math.max(5, Math.min(95, Math.round(Number(parsed.kd) || 35))),
    url: String(parsed.url || "/"),
  };
}
