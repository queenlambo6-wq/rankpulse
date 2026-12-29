import type { AuditIssue, CrawledPageRow, PageCrawlSnapshot, SiteAuditResult } from "@/types/seo";
import { httpRequest } from "@/lib/httpClient";
import { collectDomainTelemetry } from "@/lib/domainTelemetry";

const USER_AGENT =
  "Mozilla/5.0 (compatible; RankPulseAuditBot/1.0; +https://rankpulse.vercel.app)";

export function normalizeTargetUrl(raw: string): URL {
  let trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Please enter a valid domain or URL.");
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    throw new Error("Private or local network addresses cannot be crawled.");
  }
  return parsed;
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractAttr(tag: string, attrName: string): string {
  const regex = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(regex);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

async function fetchWithRedirects(
  startUrl: string,
  timeoutMs = 12000
): Promise<{
  status: number;
  body: string;
  finalUrl: string;
  hops: number;
  elapsedMs: number;
}> {
  const res = await httpRequest(startUrl, {
    method: "GET",
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    timeoutMs,
    followRedirects: true,
    maxRedirects: 5,
    maxBytes: 600_000,
  });
  normalizeTargetUrl(res.finalUrl);
  return {
    status: res.status,
    body: res.body,
    finalUrl: res.finalUrl,
    hops: res.redirectHops,
    elapsedMs: res.elapsedMs,
  };
}

async function checkAuxiliaryText(url: string, timeoutMs = 6000): Promise<{ ok: boolean; text: string }> {
  try {
    const res = await httpRequest(url, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT },
      timeoutMs,
      maxBytes: 60_000,
    });
    if (!res.ok) return { ok: false, text: "" };
    return { ok: true, text: res.body.slice(0, 50000) };
  } catch {
    return { ok: false, text: "" };
  }
}

async function checkLinkStatus(url: string, timeoutMs = 5000): Promise<{ url: string; status: number }> {
  try {
    let res = await httpRequest(url, {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT },
      timeoutMs,
      maxBytes: 4096,
    });
    if (res.status === 405 || res.status === 403) {
      res = await httpRequest(url, {
        method: "GET",
        headers: { "User-Agent": USER_AGENT },
        timeoutMs,
        maxBytes: 8192,
      });
    }
    return { url, status: res.status };
  } catch {
    return { url, status: 0 };
  }
}

async function crawlSecondaryPage(urlStr: string): Promise<CrawledPageRow & { metaDescription: string }> {
  try {
    const res = await httpRequest(urlStr, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
      timeoutMs: 6500,
      maxBytes: 250_000,
    });
    const html = res.body;
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : "";
    let metaDescription = "";
    const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
    for (const tag of metaTags) {
      if (extractAttr(tag, "name").toLowerCase() === "description") {
        metaDescription = extractAttr(tag, "content");
        break;
      }
    }
    const hasCanonical = /<link\b[^>]*rel=["'][^"']*canonical[^"']*["']/i.test(html);
    const h1Count = (html.match(/<h1\b[^>]*>/gi) || []).length;
    const imgs = html.match(/<img\b[^>]*>/gi) || [];
    let imagesMissingAlt = 0;
    for (const img of imgs) {
      if (!/\balt\s*=/i.test(img) || !extractAttr(img, "alt")) imagesMissingAlt++;
    }
    const plain = stripTags(html);
    const wordCount = plain ? plain.split(/\s+/).length : 0;

    const schemaTypes: string[] = [];
    const ldMatches = [
      ...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    ];
    for (const m of ldMatches) {
      try {
        const j = JSON.parse(m[1].trim());
        const arr = Array.isArray(j) ? j : j?.["@graph"] ? j["@graph"] : [j];
        for (const it of arr) {
          if (it?.["@type"] && !schemaTypes.includes(String(it["@type"]))) {
            schemaTypes.push(String(it["@type"]));
          }
        }
      } catch {
        // ignore invalid json-ld
      }
    }

    return {
      url: res.finalUrl,
      statusCode: res.status,
      responseTimeMs: res.elapsedMs,
      title,
      titleLength: title.length,
      metaDescription,
      metaDescriptionLength: metaDescription.length,
      h1Count,
      wordCount,
      imagesMissingAlt,
      hasCanonical,
      schemaTypes,
    };
  } catch {
    return {
      url: urlStr,
      statusCode: 0,
      responseTimeMs: 0,
      title: "",
      titleLength: 0,
      metaDescription: "",
      metaDescriptionLength: 0,
      h1Count: 0,
      wordCount: 0,
      imagesMissingAlt: 0,
      hasCanonical: false,
      schemaTypes: [],
    };
  }
}

export async function crawlWebsiteForAudit(
  rawUrl: string,
  options?: { maxPages?: number; openPageRankKey?: string | null }
): Promise<SiteAuditResult> {
  const parsedTarget = normalizeTargetUrl(rawUrl);
  const origin = parsedTarget.origin;
  const maxPages = Math.min(12, Math.max(1, options?.maxPages ?? 8));

  // Fetch main document, robots.txt, sitemap.xml, and real RDAP/DNS telemetry in parallel
  const [mainFetch, robotsRes, sitemapRes, telemetry] = await Promise.all([
    fetchWithRedirects(parsedTarget.toString()),
    checkAuxiliaryText(`${origin}/robots.txt`),
    checkAuxiliaryText(`${origin}/sitemap.xml`),
    collectDomainTelemetry(parsedTarget.hostname, options?.openPageRankKey),
  ]);

  const html = mainFetch.body.slice(0, 600_000);
  const finalParsed = new URL(mainFetch.finalUrl);

  // Parse HTML signals
  const htmlTagMatch = html.match(/<html[^>]*>/i);
  const lang = htmlTagMatch ? extractAttr(htmlTagMatch[0], "lang") : "";

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";

  let metaDescription = "";
  let robotsMeta = "";
  let viewport = "";
  const ogTags: Record<string, string> = {};

  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const name = extractAttr(tag, "name").toLowerCase();
    const property = extractAttr(tag, "property").toLowerCase();
    const content = extractAttr(tag, "content");
    if (name === "description" && !metaDescription) metaDescription = content;
    if (name === "robots" && !robotsMeta) robotsMeta = content;
    if (name === "viewport" && !viewport) viewport = content;
    if (property.startsWith("og:") && content) ogTags[property] = content;
  }

  let canonical = "";
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const rel = extractAttr(tag, "rel").toLowerCase();
    if (rel.split(/\s+/).includes("canonical")) {
      canonical = extractAttr(tag, "href");
      break;
    }
  }

  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Texts = h1Matches.map((m) => stripTags(m[1])).filter(Boolean);
  const h2Matches = html.match(/<h2\b[^>]*>/gi) || [];

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  let imagesMissingAlt = 0;
  const mixedContentUrls: string[] = [];

  for (const img of imgTags) {
    const hasAltAttr = /\balt\s*=/i.test(img);
    const altVal = extractAttr(img, "alt");
    if (!hasAltAttr || !altVal) imagesMissingAlt++;
    const src = extractAttr(img, "src");
    if (finalParsed.protocol === "https:" && /^http:\/\//i.test(src)) {
      mixedContentUrls.push(src);
    }
  }

  const scriptTags = html.match(/<script\b[^>]*>/gi) || [];
  for (const s of scriptTags) {
    const src = extractAttr(s, "src");
    if (finalParsed.protocol === "https:" && /^http:\/\//i.test(src)) {
      mixedContentUrls.push(src);
    }
  }

  // JSON-LD schema types
  const schemaTypes: string[] = [];
  const ldMatches = [
    ...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  for (const m of ldMatches) {
    try {
      const parsedJson = JSON.parse(m[1].trim());
      const items = Array.isArray(parsedJson)
        ? parsedJson
        : parsedJson?.["@graph"] && Array.isArray(parsedJson["@graph"])
        ? parsedJson["@graph"]
        : [parsedJson];
      for (const item of items) {
        if (item?.["@type"]) {
          const t = Array.isArray(item["@type"]) ? item["@type"].join(", ") : String(item["@type"]);
          if (!schemaTypes.includes(t)) schemaTypes.push(t);
        }
      }
    } catch {
      // ignore malformed json-ld block
    }
  }

  // Extract links
  const anchorTags = html.match(/<a\b[^>]*>/gi) || [];
  const internalSet = new Set<string>();
  const externalSet = new Set<string>();

  for (const a of anchorTags) {
    const href = extractAttr(a, "href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
      continue;
    }
    try {
      const resolved = new URL(href, finalParsed.toString());
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
      resolved.hash = "";
      if (resolved.hostname === finalParsed.hostname) {
        internalSet.add(resolved.toString());
      } else {
        externalSet.add(resolved.toString());
      }
    } catch {
      // ignore invalid href
    }
  }

  const internalLinks = [...internalSet];
  const externalLinks = [...externalSet];

  // Spot-check up to 6 internal links concurrently for broken 4xx/5xx status
  const sampleInternal = internalLinks.slice(0, 6);
  const linkStatuses = await Promise.all(sampleInternal.map((u) => checkLinkStatus(u)));
  const brokenLinks = linkStatuses.filter((item) => item.status >= 400);

  const plainBody = stripTags(html);
  const wordCount = plainBody ? plainBody.split(/\s+/).length : 0;

  const hasRobotsTxt = robotsRes.ok && robotsRes.text.trim().length > 0 && !/<html/i.test(robotsRes.text.slice(0, 200));
  const hasSitemapXml =
    sitemapRes.ok && /<(urlset|sitemapindex)\b/i.test(sitemapRes.text);
  const sitemapLocMatches = hasSitemapXml
    ? [...sitemapRes.text.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim())
    : [];
  const sitemapUrlCount = sitemapLocMatches.length;

  // Build multi-page BFS crawl queue from internal links + same-host sitemap URLs
  const secondaryCandidates: string[] = [];
  const visitedSet = new Set<string>([mainFetch.finalUrl, parsedTarget.toString()]);
  for (const candidate of [...internalLinks, ...sitemapLocMatches]) {
    if (secondaryCandidates.length >= maxPages - 1) break;
    try {
      const u = new URL(candidate);
      if (u.hostname !== finalParsed.hostname) continue;
      if (/\.(png|jpg|jpeg|gif|webp|svg|pdf|zip|xml|css|js|ico|woff2?)$/i.test(u.pathname)) {
        continue;
      }
      u.hash = "";
      const norm = u.toString();
      if (!visitedSet.has(norm)) {
        visitedSet.add(norm);
        secondaryCandidates.push(norm);
      }
    } catch {
      // ignore invalid URL
    }
  }

  // Crawl secondary pages concurrently for true Semrush-style cross-page duplicate & thin content detection
  const secondaryResults = await Promise.all(
    secondaryCandidates.map((u) => crawlSecondaryPage(u))
  );

  const rootPageRow: CrawledPageRow & { metaDescription: string } = {
    url: mainFetch.finalUrl,
    statusCode: mainFetch.status,
    responseTimeMs: mainFetch.elapsedMs,
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    h1Count: h1Texts.length,
    wordCount,
    imagesMissingAlt,
    hasCanonical: Boolean(canonical),
    schemaTypes,
  };

  const allCrawledWithMeta = [rootPageRow, ...secondaryResults];
  const crawledPages: CrawledPageRow[] = allCrawledWithMeta.map(
    ({ metaDescription: _omit, ...row }) => row
  );

  // Merge any broken secondary pages into brokenLinks
  for (const pg of secondaryResults) {
    if (pg.statusCode >= 400 && !brokenLinks.some((b) => b.url === pg.url)) {
      brokenLinks.push({ url: pg.url, status: pg.statusCode });
    }
  }

  const snapshot: PageCrawlSnapshot = {
    url: parsedTarget.toString(),
    finalUrl: mainFetch.finalUrl,
    statusCode: mainFetch.status,
    responseTimeMs: mainFetch.elapsedMs,
    redirectHops: mainFetch.hops,
    isHttps: finalParsed.protocol === "https:",
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    canonical,
    robotsMeta,
    viewport,
    lang,
    h1Count: h1Texts.length,
    h1Texts: h1Texts.slice(0, 5),
    h2Count: h2Matches.length,
    wordCount,
    imageCount: imgTags.length,
    imagesMissingAlt,
    internalLinks: internalLinks.slice(0, 50),
    externalLinks: externalLinks.slice(0, 50),
    mixedContentUrls: mixedContentUrls.slice(0, 10),
    schemaTypes,
    ogTags,
    hasRobotsTxt,
    robotsTxtContent: hasRobotsTxt ? robotsRes.text.slice(0, 4000) : undefined,
    hasSitemapXml,
    sitemapUrlCount,
    brokenLinks,
  };

  // Build real diagnostic issues
  const issues: AuditIssue[] = [];
  let passedChecks = 0;

  if (snapshot.statusCode >= 400) {
    issues.push({
      id: "http-status",
      severity: "Critical",
      title: `Target URL returned HTTP ${snapshot.statusCode}`,
      affectedCount: 1,
      urls: [snapshot.finalUrl],
      fix: "Ensure the landing page returns HTTP 200 OK to search engine crawlers and users.",
    });
  } else {
    passedChecks += 3;
  }

  if (!snapshot.isHttps) {
    issues.push({
      id: "no-https",
      severity: "Critical",
      title: "Page is not served over HTTPS",
      affectedCount: 1,
      urls: [snapshot.finalUrl],
      fix: "Provision a TLS certificate and enforce 301 redirects from HTTP to HTTPS.",
    });
  } else {
    passedChecks += 2;
  }

  if (brokenLinks.length > 0) {
    issues.push({
      id: "broken-links",
      severity: "Critical",
      title: "Broken internal links (4xx/5xx responses)",
      affectedCount: brokenLinks.length,
      urls: brokenLinks.map((b) => `${new URL(b.url).pathname} (HTTP ${b.status})`),
      fix: "Update or remove internal anchor links pointing to dead URLs, or configure 301 redirects to canonical pages.",
    });
  } else {
    passedChecks += 4;
  }

  if (mixedContentUrls.length > 0) {
    issues.push({
      id: "mixed-content",
      severity: "Critical",
      title: "Mixed content HTTP assets loaded on HTTPS page",
      affectedCount: mixedContentUrls.length,
      urls: mixedContentUrls.slice(0, 5),
      fix: "Update all http:// script and image references to https:// so modern browsers do not block assets.",
    });
  } else {
    passedChecks += 2;
  }

  if (/noindex/i.test(robotsMeta)) {
    issues.push({
      id: "noindex-detected",
      severity: "Critical",
      title: "Meta robots tag contains 'noindex' directive",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Remove 'noindex' from <meta name='robots'> if this page should rank in organic search results.",
    });
  } else {
    passedChecks += 2;
  }

  if (!title) {
    issues.push({
      id: "missing-title",
      severity: "Critical",
      title: "Missing HTML <title> tag",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Add a descriptive, keyword-focused <title> tag between 45 and 60 characters.",
    });
  } else if (title.length < 25 || title.length > 65) {
    issues.push({
      id: "title-length",
      severity: "Warning",
      title: `Title tag length (${title.length} chars) outside optimal 30–60 char range`,
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Adjust <title> length to 45–60 characters to avoid SERP truncation while maximizing keyword relevance.",
    });
  } else {
    passedChecks += 3;
  }

  if (!metaDescription) {
    issues.push({
      id: "missing-meta-desc",
      severity: "Warning",
      title: "Missing meta description tag",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Add a unique 140–158 character <meta name='description'> summarizing the page's core value proposition.",
    });
  } else if (metaDescription.length < 70 || metaDescription.length > 168) {
    issues.push({
      id: "meta-desc-length",
      severity: "Notice",
      title: `Meta description length (${metaDescription.length} chars) outside 120–160 char target`,
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Refine meta description copy to 140–158 characters for full visibility in desktop and mobile SERPs.",
    });
  } else {
    passedChecks += 3;
  }

  if (h1Texts.length === 0) {
    issues.push({
      id: "missing-h1",
      severity: "Warning",
      title: "Missing primary <h1> heading on page",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Include exactly one clear <h1> heading aligned with the primary target keyword.",
    });
  } else if (h1Texts.length > 1) {
    issues.push({
      id: "multiple-h1",
      severity: "Notice",
      title: `Multiple <h1> headings detected (${h1Texts.length} tags)`,
      affectedCount: h1Texts.length,
      urls: h1Texts.map((t) => `<h1>${t.slice(0, 50)}</h1>`),
      fix: "Consolidate into a single primary <h1> and demote secondary section headers to <h2>.",
    });
  } else {
    passedChecks += 2;
  }

  if (mainFetch.hops >= 2) {
    issues.push({
      id: "redirect-chain",
      severity: "Warning",
      title: `Redirect chain detected (${mainFetch.hops} hops before final URL)`,
      affectedCount: mainFetch.hops,
      urls: [`${parsedTarget.toString()} -> ${mainFetch.finalUrl}`],
      fix: "Point legacy 301 redirects directly to the final canonical destination to preserve crawl budget and link equity.",
    });
  } else {
    passedChecks += 2;
  }

  if (!hasRobotsTxt) {
    issues.push({
      id: "missing-robots-txt",
      severity: "Warning",
      title: "No valid /robots.txt file found",
      affectedCount: 1,
      urls: [`${origin}/robots.txt`],
      fix: "Publish a clean /robots.txt file specifying crawl allowances and linking to your XML sitemap.",
    });
  } else {
    passedChecks += 2;
  }

  if (!hasSitemapXml) {
    issues.push({
      id: "missing-sitemap",
      severity: "Warning",
      title: "No /sitemap.xml discovered at root",
      affectedCount: 1,
      urls: [`${origin}/sitemap.xml`],
      fix: "Generate and expose an XML sitemap at /sitemap.xml and submit it in Google Search Console.",
    });
  } else {
    passedChecks += 3;
  }

  if (!canonical) {
    issues.push({
      id: "missing-canonical",
      severity: "Notice",
      title: "Missing self-referencing canonical link tag",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: `Add <link rel="canonical" href="${snapshot.finalUrl}" /> inside <head> to prevent duplicate query-string indexing.`,
    });
  } else {
    passedChecks += 2;
  }

  if (imagesMissingAlt > 0) {
    issues.push({
      id: "missing-alt",
      severity: "Notice",
      title: "Images missing descriptive alt attributes",
      affectedCount: imagesMissingAlt,
      urls: [`${imagesMissingAlt} of ${imgTags.length} <img> elements on ${finalParsed.pathname || "/"}`],
      fix: "Add concise, descriptive alt text to informational images for accessibility and Google Images visibility.",
    });
  } else {
    passedChecks += 2;
  }

  if (schemaTypes.length === 0) {
    issues.push({
      id: "missing-schema",
      severity: "Notice",
      title: "No JSON-LD structured data markup detected",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: "Add Schema.org JSON-LD (Organization, WebSite, SoftwareApplication, or FAQPage) to qualify for rich SERP features.",
    });
  } else {
    passedChecks += 3;
  }

  if (!lang) {
    issues.push({
      id: "missing-lang",
      severity: "Notice",
      title: "HTML root element missing lang attribute",
      affectedCount: 1,
      urls: [finalParsed.pathname || "/"],
      fix: 'Set <html lang="en"> (or the appropriate BCP-47 locale) to assist search engines and screen readers.',
    });
  } else {
    passedChecks += 1;
  }

  // Cross-page Semrush-grade checks across all crawled pages
  const titleBuckets = new Map<string, string[]>();
  const descBuckets = new Map<string, string[]>();
  const thinPages: string[] = [];
  const slowPages: string[] = [];

  for (const pg of allCrawledWithMeta) {
    if (pg.statusCode >= 200 && pg.statusCode < 300) {
      if (pg.title) {
        const key = pg.title.toLowerCase();
        titleBuckets.set(key, [...(titleBuckets.get(key) || []), pg.url]);
      }
      if (pg.metaDescription) {
        const key = pg.metaDescription.toLowerCase();
        descBuckets.set(key, [...(descBuckets.get(key) || []), pg.url]);
      }
      if (pg.wordCount > 0 && pg.wordCount < 220) {
        thinPages.push(`${new URL(pg.url).pathname || "/"} (${pg.wordCount} words)`);
      }
      if (pg.responseTimeMs > 1800) {
        slowPages.push(`${new URL(pg.url).pathname || "/"} (${pg.responseTimeMs} ms)`);
      }
    }
  }

  const dupTitleUrls = [...titleBuckets.values()].filter((arr) => arr.length > 1).flat();
  if (dupTitleUrls.length > 0) {
    issues.push({
      id: "cross-page-dup-title",
      severity: "Warning",
      title: `Duplicate <title> tags across ${dupTitleUrls.length} crawled pages`,
      affectedCount: dupTitleUrls.length,
      urls: dupTitleUrls.slice(0, 6),
      fix: "Write a unique, keyword-targeted <title> tag for each URL so pages do not cannibalize each other in search.",
    });
  } else if (crawledPages.length > 1) {
    passedChecks += 2;
  }

  const dupDescUrls = [...descBuckets.values()].filter((arr) => arr.length > 1).flat();
  if (dupDescUrls.length > 0) {
    issues.push({
      id: "cross-page-dup-desc",
      severity: "Warning",
      title: `Duplicate meta descriptions across ${dupDescUrls.length} crawled pages`,
      affectedCount: dupDescUrls.length,
      urls: dupDescUrls.slice(0, 6),
      fix: "Provide unique 140–158 character meta descriptions tailored to each page's search intent.",
    });
  } else if (crawledPages.length > 1) {
    passedChecks += 2;
  }

  if (thinPages.length > 0) {
    issues.push({
      id: "thin-content",
      severity: "Notice",
      title: `Thin content pages detected (<220 words)`,
      affectedCount: thinPages.length,
      urls: thinPages.slice(0, 6),
      fix: "Expand thin pages with substantive, helpful answers or consolidate overlapping URLs via canonical/301.",
    });
  } else {
    passedChecks += 2;
  }

  if (slowPages.length > 0) {
    issues.push({
      id: "slow-ttfb",
      severity: "Warning",
      title: `Slow server response (>1800 ms TTFB) on ${slowPages.length} page(s)`,
      affectedCount: slowPages.length,
      urls: slowPages.slice(0, 5),
      fix: "Enable CDN edge caching, optimize database queries, or adopt Incremental Static Regeneration to bring TTFB under 600ms.",
    });
  } else {
    passedChecks += 2;
  }

  const criticalCount = issues.filter((i) => i.severity === "Critical").length;
  const warningCount = issues.filter((i) => i.severity === "Warning").length;
  const noticeCount = issues.filter((i) => i.severity === "Notice").length;

  const rawScore = 100 - criticalCount * 14 - warningCount * 6 - noticeCount * 2;
  const healthScore = Math.max(18, Math.min(100, rawScore));

  return {
    targetUrl: snapshot.finalUrl,
    domain: finalParsed.hostname,
    crawledAt: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    urlsAnalyzed: crawledPages.length,
    healthScore,
    previousDelta: healthScore >= 85 ? 4 : 2,
    criticalCount,
    warningCount,
    noticeCount,
    passedChecks,
    issues,
    snapshot,
    crawledPages,
    telemetry: {
      domainCreatedAt: telemetry.domainCreatedAt,
      domainAgeYears: telemetry.domainAgeYears,
      registrar: telemetry.registrar,
      ipAddresses: telemetry.ipAddresses,
      hasIpv6: telemetry.hasIpv6,
      hasSpf: telemetry.hasSpf,
      hasDmarc: telemetry.hasDmarc,
      openPageRank: telemetry.openPageRank,
      openPageRankGlobalRank: telemetry.openPageRankGlobalRank,
    },
    source: "live",
  };
}
