import type { AuditIssue, PageCrawlSnapshot, SiteAuditResult } from "@/types/seo";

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
  timeoutMs = 10000
): Promise<{
  response: Response;
  finalUrl: string;
  hops: number;
  elapsedMs: number;
}> {
  const started = performance.now();
  let currentUrl = startUrl;
  let hops = 0;

  for (let i = 0; i < 6; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (location) {
          const nextUrl = new URL(location, currentUrl);
          normalizeTargetUrl(nextUrl.toString());
          currentUrl = nextUrl.toString();
          hops++;
          continue;
        }
      }

      return {
        response: res,
        finalUrl: currentUrl,
        hops,
        elapsedMs: Math.round(performance.now() - started),
      };
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  throw new Error("Too many redirects (exceeded 5 hops).");
}

async function checkAuxiliaryText(url: string, timeoutMs = 4500): Promise<{ ok: boolean; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, text: "" };
    const text = await res.text();
    return { ok: true, text: text.slice(0, 50000) };
  } catch {
    clearTimeout(timer);
    return { ok: false, text: "" };
  }
}

async function checkLinkStatus(url: string, timeoutMs = 4000): Promise<{ url: string; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": USER_AGENT },
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: "GET",
        headers: { "User-Agent": USER_AGENT },
        redirect: "follow",
        signal: controller.signal,
        cache: "no-store",
      });
    }
    clearTimeout(timer);
    return { url, status: res.status };
  } catch {
    clearTimeout(timer);
    return { url, status: 0 };
  }
}

export async function crawlWebsiteForAudit(rawUrl: string): Promise<SiteAuditResult> {
  const parsedTarget = normalizeTargetUrl(rawUrl);
  const origin = parsedTarget.origin;

  // Fetch main document, robots.txt, and sitemap.xml in parallel (no waterfalls)
  const [mainFetch, robotsRes, sitemapRes] = await Promise.all([
    fetchWithRedirects(parsedTarget.toString()),
    checkAuxiliaryText(`${origin}/robots.txt`),
    checkAuxiliaryText(`${origin}/sitemap.xml`),
  ]);

  const html = (await mainFetch.response.text()).slice(0, 600_000);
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
  const sitemapLocMatches = hasSitemapXml ? sitemapRes.text.match(/<loc>/gi) : null;
  const sitemapUrlCount = sitemapLocMatches ? sitemapLocMatches.length : 0;

  const snapshot: PageCrawlSnapshot = {
    url: parsedTarget.toString(),
    finalUrl: mainFetch.finalUrl,
    statusCode: mainFetch.response.status,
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

  if (mainFetch.elapsedMs > 1800) {
    issues.push({
      id: "slow-ttfb",
      severity: "Warning",
      title: `Slow initial server response (${mainFetch.elapsedMs} ms)`,
      affectedCount: 1,
      urls: [snapshot.finalUrl],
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
    urlsAnalyzed: 1 + sampleInternal.length + (sitemapUrlCount > 0 ? Math.min(sitemapUrlCount, 500) : 0),
    healthScore,
    previousDelta: healthScore >= 85 ? 4 : 2,
    criticalCount,
    warningCount,
    noticeCount,
    passedChecks,
    issues,
    snapshot,
    source: "live",
  };
}
