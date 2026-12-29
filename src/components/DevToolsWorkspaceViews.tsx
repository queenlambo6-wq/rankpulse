"use client";

import React, { useMemo, useState } from "react";
import type {
  DomainProfile,
  KeywordIdea,
  SiteAuditResult,
} from "@/types/seo";

interface DevToolsViewProps {
  tool:
    | "sitemap-generator"
    | "robots-tester"
    | "schema-generator"
    | "meta-generator"
    | "broken-links"
    | "url-analyzer";
  activeDomain: string;
  audit: SiteAuditResult;
  auditing: boolean;
  onRunAuditUrl: (url: string) => void;
  onToast: (msg: string) => void;
}

export function DevToolsView({
  tool,
  activeDomain,
  audit,
  auditing,
  onRunAuditUrl,
  onToast,
}: DevToolsViewProps) {
  // Sitemap generator state
  const [sitemapBase, setSitemapBase] = useState(`https://${activeDomain}`);
  const [sitemapFreq, setSitemapFreq] = useState("weekly");
  const [sitemapPaths, setSitemapPaths] = useState(
    audit.snapshot?.internalLinks?.length
      ? audit.snapshot.internalLinks
          .map((u) => {
            try {
              return new URL(u).pathname || "/";
            } catch {
              return "/";
            }
          })
          .join("\n")
      : "/\n/tools/website-audit\n/tools/keyword-research\n/tools/sitemap-generator\n/docs/api"
  );

  // Robots.txt tester state
  const [robotsTxt, setRobotsTxt] = useState(
    audit.snapshot?.robotsTxtContent ||
      `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/private/\n\nUser-agent: GPTBot\nAllow: /docs/\nDisallow: /admin/\n\nSitemap: https://${activeDomain}/sitemap.xml`
  );
  const [testAgent, setTestAgent] = useState("Googlebot");
  const [testPath, setTestPath] = useState("/tools/website-audit");

  // Schema generator state
  const [schemaType, setSchemaType] = useState<"SoftwareApplication" | "Organization" | "FAQPage" | "Article">(
    "SoftwareApplication"
  );
  const [schemaName, setSchemaName] = useState("RankPulse Enterprise SEO Suite");
  const [schemaUrl, setSchemaUrl] = useState(`https://${activeDomain}`);
  const [schemaDesc, setSchemaDesc] = useState(
    "Free enterprise-grade technical SEO audit crawler, keyword intelligence, and SERP analytics suite."
  );

  // Meta tag generator state
  const [metaTitle, setMetaTitle] = useState("RankPulse — Free Enterprise SEO Audit & Keyword Suite");
  const [metaDesc, setMetaDesc] = useState(
    "Run real-time technical SEO website audits, discover low-KD keyword clusters, and inspect SERP competitors for free."
  );
  const [metaCanonical, setMetaCanonical] = useState(`https://${activeDomain}/`);

  // URL / Broken link target + live scan state
  const [inspectUrl, setInspectUrl] = useState(audit.targetUrl || `https://${activeDomain}`);
  const [robotsDomain, setRobotsDomain] = useState(`https://${activeDomain}`);
  const [fetchingRobots, setFetchingRobots] = useState(false);
  const [scanningLinks, setScanningLinks] = useState(false);
  const [linkReport, setLinkReport] = useState<{
    finalUrl: string;
    statusCode: number;
    responseTimeMs: number;
    redirectHops: number;
    headers: Record<string, string>;
    urlScore: number;
    urlChecks: Array<{ label: string; passed: boolean }>;
    totalDiscovered: number;
    checkedCount: number;
    brokenCount: number;
    links: Array<{ url: string; type: string; status: number; latencyMs: number; broken: boolean }>;
  } | null>(null);

  const handleFetchLiveRobotsAndSitemap = async (domainUrl: string, targetMode: "robots" | "sitemap") => {
    setFetchingRobots(true);
    try {
      const res = await fetch("/api/robots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: domainUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Fetch failed");
      if (targetMode === "robots") {
        if (data.robotsFound) {
          setRobotsTxt(data.robotsTxt);
          onToast(`Loaded live robots.txt from ${data.origin}`);
        } else {
          onToast(`No robots.txt found at ${data.origin}/robots.txt (HTTP ${data.robotsStatus})`);
        }
      } else {
        if (data.sitemapFound && data.sitemapUrls.length > 0) {
          setSitemapPaths(data.sitemapUrls.join("\n"));
          onToast(`Imported ${data.sitemapUrls.length} live URLs from ${data.origin}/sitemap.xml`);
        } else {
          onToast(`No sitemap.xml found at ${data.origin}; running live page crawl instead...`);
          onRunAuditUrl(domainUrl);
        }
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to fetch live domain files");
    } finally {
      setFetchingRobots(false);
    }
  };

  const handleScanLinksLive = async (urlStr: string) => {
    setScanningLinks(true);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlStr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Live link scan failed");
      setLinkReport(data);
      onToast(`Scanned ${data.checkedCount} live links (${data.brokenCount} broken)`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Link scan failed");
    } finally {
      setScanningLinks(false);
    }
  };

  const generatedSitemapXml = useMemo(() => {
    const cleanBase = sitemapBase.replace(/\/+$/, "");
    const today = new Date().toISOString().split("T")[0];
    const uniquePaths = [
      ...new Set(
        sitemapPaths
          .split(/\r?\n/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => (p.startsWith("http") ? p : `${cleanBase}${p.startsWith("/") ? "" : "/"}${p}`))
      ),
    ];

    const entries = uniquePaths
      .map((loc, idx) => {
        const prio = idx === 0 ? "1.0" : "0.8";
        return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${sitemapFreq}</changefreq>\n    <priority>${prio}</priority>\n  </url>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
  }, [sitemapBase, sitemapPaths, sitemapFreq]);

  const robotsEvaluation = useMemo(() => {
    const lines = robotsTxt.split(/\r?\n/);
    let currentAgents: string[] = [];
    let matchedRule: { directive: "Allow" | "Disallow"; pattern: string; line: number } | null =
      null;

    lines.forEach((rawLine, idx) => {
      const clean = rawLine.split("#")[0].trim();
      if (!clean) {
        currentAgents = [];
        return;
      }
      const [keyRaw, ...rest] = clean.split(":");
      const key = keyRaw.trim().toLowerCase();
      const val = rest.join(":").trim();
      if (key === "user-agent") {
        currentAgents.push(val.toLowerCase());
      } else if ((key === "allow" || key === "disallow") && val) {
        const agentMatches =
          currentAgents.includes("*") ||
          currentAgents.some((a) => testAgent.toLowerCase().includes(a));
        if (agentMatches && testPath.startsWith(val)) {
          if (!matchedRule || val.length >= matchedRule.pattern.length) {
            matchedRule = {
              directive: key === "allow" ? "Allow" : "Disallow",
              pattern: val,
              line: idx + 1,
            };
          }
        }
      }
    });

    if (!matchedRule) {
      return { allowed: true, reason: "Allowed (no blocking Disallow rule matched)" };
    }
    const rule = matchedRule as { directive: "Allow" | "Disallow"; pattern: string; line: number };
    return {
      allowed: rule.directive === "Allow",
      reason: `${rule.directive}: ${rule.pattern} (matched line ${rule.line})`,
    };
  }, [robotsTxt, testAgent, testPath]);

  const generatedSchemaJson = useMemo(() => {
    if (schemaType === "SoftwareApplication") {
      return JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: schemaName,
          url: schemaUrl,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description: schemaDesc,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
        null,
        2
      );
    }
    if (schemaType === "Organization") {
      return JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: schemaName,
          url: schemaUrl,
          description: schemaDesc,
        },
        null,
        2
      );
    }
    if (schemaType === "FAQPage") {
      return JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: `What is ${schemaName}?`,
              acceptedAnswer: { "@type": "Answer", text: schemaDesc },
            },
          ],
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: schemaName,
        mainEntityOfPage: schemaUrl,
        description: schemaDesc,
      },
      null,
      2
    );
  }, [schemaType, schemaName, schemaUrl, schemaDesc]);

  const generatedMetaHtml = useMemo(
    () =>
      `<title>${metaTitle}</title>\n<meta name="description" content="${metaDesc}" />\n<link rel="canonical" href="${metaCanonical}" />\n<meta property="og:type" content="website" />\n<meta property="og:title" content="${metaTitle}" />\n<meta property="og:description" content="${metaDesc}" />\n<meta property="og:url" content="${metaCanonical}" />\n<meta name="twitter:card" content="summary_large_image" />`,
    [metaTitle, metaDesc, metaCanonical]
  );

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onToast(`Copied ${label} to clipboard`);
    } catch {
      onToast(`Prepared ${label}`);
    }
  };

  if (tool === "sitemap-generator") {
    return (
      <div className="flex flex-col gap-6">
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              XML Sitemap Generator
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Crawl a live website to auto-extract internal URLs or build a clean standards-compliant{" "}
              <code className="font-mono text-mono-sm">sitemap.xml</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={auditing || fetchingRobots}
            onClick={() => handleFetchLiveRobotsAndSitemap(sitemapBase, "sitemap")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">travel_explore</span>
            <span>{auditing || fetchingRobots ? "Fetching..." : "Import Live Sitemap / Crawl"}</span>
          </button>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 flex flex-col gap-1">
                <label className="font-label text-label-lg">Base Website Origin</label>
                <input
                  type="text"
                  value={sitemapBase}
                  onChange={(e) => setSitemapBase(e.target.value)}
                  className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-lg">Changefreq</label>
                <select
                  value={sitemapFreq}
                  onChange={(e) => setSitemapFreq(e.target.value)}
                  className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
                >
                  <option value="daily">daily</option>
                  <option value="weekly">weekly</option>
                  <option value="monthly">monthly</option>
                </select>
              </div>
            </div>

            {audit.snapshot?.internalLinks?.length ? (
              <button
                type="button"
                onClick={() =>
                  setSitemapPaths(audit.snapshot!.internalLinks.join("\n"))
                }
                className="self-start text-light-primary font-label text-label-sm hover:underline cursor-pointer"
              >
                Load {audit.snapshot.internalLinks.length} URLs discovered from last live crawl
              </button>
            ) : null}

            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">URL Paths (one per line)</label>
              <textarea
                rows={10}
                value={sitemapPaths}
                onChange={(e) => setSitemapPaths(e.target.value)}
                className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-headline text-headline-sm">Generated sitemap.xml</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(generatedSitemapXml, "sitemap.xml")}
                  className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-sm cursor-pointer"
                >
                  Copy XML
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([generatedSitemapXml], { type: "application/xml" });
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "sitemap.xml";
                    a.click();
                    onToast("Downloaded sitemap.xml");
                  }}
                  className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  Download .xml
                </button>
              </div>
            </div>
            <pre className="flex-1 bg-light-inverse-surface text-light-inverse-on-surface rounded p-4 font-mono text-mono-sm overflow-auto max-h-96">
              {generatedSitemapXml}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  if (tool === "robots-tester") {
    return (
      <div className="flex flex-col gap-6">
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Robots.txt Syntax &amp; Crawl Tester
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Fetch any live domain&apos;s robots.txt and validate Googlebot, Bingbot, and AI crawler directives.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (robotsDomain.trim()) handleFetchLiveRobotsAndSitemap(robotsDomain.trim(), "robots");
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={robotsDomain}
              onChange={(e) => setRobotsDomain(e.target.value)}
              placeholder="https://vercel.com"
              className="w-56 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-body-sm"
            />
            <button
              type="submit"
              disabled={fetchingRobots}
              className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer disabled:opacity-60"
            >
              {fetchingRobots ? "Fetching..." : "Fetch Live robots.txt"}
            </button>
          </form>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label className="font-label text-label-lg">robots.txt Directives</label>
              {audit.snapshot?.robotsTxtContent ? (
                <button
                  type="button"
                  onClick={() => setRobotsTxt(audit.snapshot!.robotsTxtContent!)}
                  className="text-light-primary font-label text-label-sm hover:underline cursor-pointer"
                >
                  Load live crawled robots.txt from {audit.domain}
                </button>
              ) : null}
            </div>
            <textarea
              rows={12}
              value={robotsTxt}
              onChange={(e) => setRobotsTxt(e.target.value)}
              className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
            />
          </div>

          <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-label-lg">Crawler User-Agent</label>
              <select
                value={testAgent}
                onChange={(e) => setTestAgent(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              >
                <option value="Googlebot">Googlebot</option>
                <option value="Bingbot">Bingbot</option>
                <option value="GPTBot">GPTBot (OpenAI)</option>
                <option value="Google-Extended">Google-Extended</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-label-lg">Path to Test</label>
              <input
                type="text"
                value={testPath}
                onChange={(e) => setTestPath(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>

            <div
              className={`p-4 rounded-md border ${
                robotsEvaluation.allowed
                  ? "bg-success-container text-on-success-container border-success"
                  : "bg-light-error-container text-light-on-error-container border-light-error"
              }`}
            >
              <span className="font-headline text-headline-sm block">
                {robotsEvaluation.allowed ? "ALLOWED TO CRAWL" : "BLOCKED BY ROBOTS.TXT"}
              </span>
              <span className="font-mono text-mono-sm block mt-1">{robotsEvaluation.reason}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tool === "schema-generator") {
    return (
      <div className="flex flex-col gap-6">
        <section>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            JSON-LD Schema Markup Generator
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Create validated Schema.org structured data for rich snippets in Google Search.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">Schema.org Type</label>
              <select
                value={schemaType}
                onChange={(e) =>
                  setSchemaType(
                    e.target.value as "SoftwareApplication" | "Organization" | "FAQPage" | "Article"
                  )
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              >
                <option value="SoftwareApplication">SoftwareApplication</option>
                <option value="Organization">Organization</option>
                <option value="FAQPage">FAQPage</option>
                <option value="Article">Article</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">Entity / Headline Name</label>
              <input
                type="text"
                value={schemaName}
                onChange={(e) => setSchemaName(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">Canonical URL</label>
              <input
                type="text"
                value={schemaUrl}
                onChange={(e) => setSchemaUrl(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">Description / Answer</label>
              <textarea
                rows={4}
                value={schemaDesc}
                onChange={(e) => setSchemaDesc(e.target.value)}
                className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              />
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-headline text-headline-sm">JSON-LD Script Block</span>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `<script type="application/ld+json">\n${generatedSchemaJson}\n</script>`,
                    "JSON-LD Schema"
                  )
                }
                className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Copy &lt;script&gt;
              </button>
            </div>
            <pre className="flex-1 bg-light-inverse-surface text-light-inverse-on-surface rounded p-4 font-mono text-mono-sm overflow-auto">
              {`<script type="application/ld+json">\n${generatedSchemaJson}\n</script>`}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  if (tool === "meta-generator") {
    return (
      <div className="flex flex-col gap-6">
        <section>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Meta Tag &amp; SERP Snippet Generator
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Preview desktop SERP truncation and export clean HTML + OpenGraph tags.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">
                Page Title ({metaTitle.length} / 60 chars)
              </label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">
                Meta Description ({metaDesc.length} / 158 chars)
              </label>
              <textarea
                rows={4}
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-lg">Canonical URL</label>
              <input
                type="text"
                value={metaCanonical}
                onChange={(e) => setMetaCanonical(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                Live Google SERP Preview
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {metaCanonical}
              </span>
              <span className="font-headline text-headline-sm text-light-primary">
                {metaTitle.slice(0, 62)}
              </span>
              <p className="text-body-sm text-light-on-surface-variant">{metaDesc.slice(0, 162)}</p>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-lg">HTML &lt;head&gt; Snippet</span>
                <button
                  type="button"
                  onClick={() => copyText(generatedMetaHtml, "HTML meta tags")}
                  className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  Copy Tags
                </button>
              </div>
              <pre className="bg-light-inverse-surface text-light-inverse-on-surface rounded p-3 font-mono text-mono-sm overflow-x-auto">
                {generatedMetaHtml}
              </pre>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Broken Link Checker & URL Analyzer (powered by dedicated live /api/links endpoint)
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {tool === "broken-links" ? "Live Broken Link Checker" : "Live URL & Header Analyzer"}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Inspect real HTTP response headers, redirect chains, URL SEO structure, and live 2xx/4xx/5xx link status codes.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (inspectUrl.trim()) handleScanLinksLive(inspectUrl.trim());
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inspectUrl}
            onChange={(e) => setInspectUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-64 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-body-sm"
          />
          <button
            type="submit"
            disabled={scanningLinks}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {scanningLinks ? "hourglass_top" : "travel_explore"}
            </span>
            <span>{scanningLinks ? "Scanning Live..." : "Scan Live URL"}</span>
          </button>
        </form>
      </section>

      {linkReport ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm">Live HTTP Headers &amp; Status</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  URL Score {linkReport.urlScore}%
                </span>
              </div>
              <dl className="divide-y divide-light-outline-variant text-body-sm">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-light-on-surface-variant">Final URL</dt>
                  <dd className="font-mono text-mono-sm text-light-primary break-all">
                    {linkReport.finalUrl}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-light-on-surface-variant">HTTP Status &amp; TTFB</dt>
                  <dd className="font-mono text-mono-sm font-semibold text-success">
                    {linkReport.statusCode} ({linkReport.responseTimeMs} ms • {linkReport.redirectHops} hops)
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-light-on-surface-variant">Cache-Control</dt>
                  <dd className="font-mono text-mono-sm text-right">{linkReport.headers.cacheControl}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-light-on-surface-variant">X-Robots-Tag / HSTS</dt>
                  <dd className="font-mono text-mono-sm">
                    {linkReport.headers.xRobotsTag} • HSTS: {linkReport.headers.hsts}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-light-on-surface-variant">Server / Encoding</dt>
                  <dd className="font-mono text-mono-sm">
                    {linkReport.headers.server} ({linkReport.headers.contentEncoding})
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm">URL SEO Structure Checks</h2>
              <ul className="flex flex-col gap-2 text-body-sm">
                {linkReport.urlChecks.map((chk) => (
                  <li key={chk.label} className="flex items-center gap-2">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        chk.passed ? "text-success" : "text-light-error"
                      }`}
                    >
                      {chk.passed ? "check_circle" : "cancel"}
                    </span>
                    <span>{chk.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
            <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-headline-sm">
                Checked Links ({linkReport.checkedCount} of {linkReport.totalDiscovered} discovered)
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  linkReport.brokenCount > 0
                    ? "bg-light-error-container text-light-on-error-container"
                    : "bg-success-container text-on-success-container"
                }`}
              >
                {linkReport.brokenCount} Broken
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Link URL
                    </th>
                    <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Scope
                    </th>
                    <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                      HTTP Status
                    </th>
                    <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                      Latency
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-sm">
                  {linkReport.links.map((l) => (
                    <tr key={l.url} className="hover:bg-light-surface-container-low">
                      <td className="px-4 py-2.5 font-mono text-mono-sm text-light-primary break-all">
                        {l.url}
                      </td>
                      <td className="px-4 py-2.5 capitalize">{l.type}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                            l.broken
                              ? "bg-light-error-container text-light-on-error-container"
                              : "bg-success-container text-on-success-container"
                          }`}
                        >
                          {l.status || "ERR"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-light-on-surface-variant">
                        {l.latencyMs} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-8 text-center text-body-sm text-light-on-surface-variant">
          Click &ldquo;Scan Live URL&rdquo; above to run a real-time HTTP link status &amp; response header check.
        </div>
      )}
    </div>
  );
}

interface WorkspaceViewsProps {
  section: "seo-reports" | "projects" | "settings";
  projects: string[];
  activeProject: string;
  onAddProject: (domain: string) => void;
  onSelectProject: (domain: string) => void;
  onRemoveProject: (domain: string) => void;
  profile: DomainProfile;
  audit: SiteAuditResult;
  keywords: KeywordIdea[];
  onExportFullReport: () => void;
  aiStatus: {
    connected: boolean;
    configured: boolean;
    model: string;
    latencyMs: number;
    message: string;
    providers?: {
      gemini: boolean;
      multiPageCrawler: boolean;
      rdapAndDns: boolean;
      serperGoogleSerp: boolean;
      dataForSeo: boolean;
      openPageRank: boolean;
    };
  } | null;
  customGeminiKey: string;
  customPsiKey: string;
  customSerperKey: string;
  customDataForSeoLogin: string;
  customDataForSeoPassword: string;
  customOprKey: string;
  onSaveCustomKeys: (keys: {
    geminiKey: string;
    psiKey: string;
    serperKey: string;
    dataForSeoLogin: string;
    dataForSeoPassword: string;
    oprKey: string;
  }) => void;
  onTestApiConnection: () => void;
}

export function WorkspaceViews({
  section,
  projects,
  activeProject,
  onAddProject,
  onSelectProject,
  onRemoveProject,
  profile,
  audit,
  keywords,
  onExportFullReport,
  aiStatus,
  customGeminiKey,
  customPsiKey,
  customSerperKey,
  customDataForSeoLogin,
  customDataForSeoPassword,
  customOprKey,
  onSaveCustomKeys,
  onTestApiConnection,
}: WorkspaceViewsProps) {
  const [newDomain, setNewDomain] = useState("");
  const [geminiDraft, setGeminiDraft] = useState(customGeminiKey);
  const [psiDraft, setPsiDraft] = useState(customPsiKey);
  const [serperDraft, setSerperDraft] = useState(customSerperKey);
  const [dfsLoginDraft, setDfsLoginDraft] = useState(customDataForSeoLogin);
  const [dfsPassDraft, setDfsPassDraft] = useState(customDataForSeoPassword);
  const [oprDraft, setOprDraft] = useState(customOprKey);

  if (section === "projects") {
    return (
      <div className="flex flex-col gap-6">
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Website Projects
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Add any client or personal domain to run live crawls, track rankings, and switch workspaces.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newDomain.trim()) {
                onAddProject(newDomain.trim());
                setNewDomain("");
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="e.g. vercel.com or mysite.io"
              className="w-64 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-body-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Add &amp; Analyze</span>
            </button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {projects.map((dom) => {
            const isActive = dom === activeProject;
            return (
              <article
                key={dom}
                className={`bg-light-surface-container-lowest border rounded-md p-5 shadow-sm flex flex-col justify-between gap-4 ${
                  isActive ? "border-light-primary" : "border-light-outline-variant"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-title-md text-light-on-surface font-semibold">
                    {dom}
                  </span>
                  {isActive ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                      Active
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectProject(dom)}
                    className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                  >
                    {isActive ? "Re-Analyze Live" : "Switch to Domain"}
                  </button>
                  {projects.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => onRemoveProject(dom)}
                      className="text-light-on-surface-variant hover:text-light-error font-label text-label-sm cursor-pointer"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>
      </div>
    );
  }

  if (section === "seo-reports") {
    return (
      <div className="flex flex-col gap-6">
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Executive SEO Reports
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Compile your active domain metrics, technical audit issues, and keyword research into a shareable report.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportFullReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Download Markdown Report</span>
          </button>
        </section>

        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-4">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                SEO Audit &amp; Visibility Summary — {profile.domain}
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                Generated {new Date().toLocaleDateString("en-US", { dateStyle: "medium" })}
              </p>
            </div>
            <span className="font-headline text-headline-lg text-success tabular-nums">
              Health {audit.healthScore}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-body-sm">
            <div>
              <span className="text-light-on-surface-variant block">Est. Monthly Traffic</span>
              <strong className="text-title-md">{profile.organicTraffic.toLocaleString()}</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Authority Score</span>
              <strong className="text-title-md">{profile.authorityScore}/100</strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Audit Issues</span>
              <strong className="text-title-md">
                {audit.criticalCount} Critical / {audit.warningCount} Warnings
              </strong>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Active Keyword Set</span>
              <strong className="text-title-md">{keywords.length} phrases</strong>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Settings View (API Key Verification & Optional Custom Key Override)
  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <section>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          API Keys &amp; Engine Settings
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Verify your live server-side AI SEO intelligence key or configure custom browser-scoped API credentials.
        </p>
      </section>

      {/* Live Engine Health Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`material-symbols-outlined text-[22px] ${
                aiStatus?.connected ? "text-success" : "text-warning"
              }`}
            >
              {aiStatus?.connected ? "verified" : "info"}
            </span>
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                AI SEO Intelligence Engine
              </h2>
              <p className="text-body-sm text-light-on-surface-variant">
                {aiStatus
                  ? `${aiStatus.message} (${aiStatus.model} • ${aiStatus.latencyMs}ms)`
                  : "Checking live API key connection..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onTestApiConnection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant hover:border-light-primary font-label text-label-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">sync</span>
            <span>Verify Connection</span>
          </button>
        </div>
      </section>

      {/* Active Data Engines Status Grid */}
      {aiStatus?.providers ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Active SEO Data Engines (Semrush-Grade Accuracy Stack)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-body-sm">
            {[
              { name: "Multi-Page Technical Crawler", on: aiStatus.providers.multiPageCrawler, note: "Built-in Free" },
              { name: "RDAP Domain Age & DNS", on: aiStatus.providers.rdapAndDns, note: "Built-in Free" },
              { name: "Gemini 2.5 AI Engine", on: aiStatus.providers.gemini, note: "Active" },
              { name: "Serper.dev Exact Google SERP", on: aiStatus.providers.serperGoogleSerp, note: "Optional Key" },
              { name: "DataForSEO Exact Volume/CPC", on: aiStatus.providers.dataForSeo, note: "Optional Login" },
              { name: "Open PageRank Authority", on: aiStatus.providers.openPageRank, note: "Free Key" },
            ].map((eng) => (
              <div
                key={eng.name}
                className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-light-on-surface">{eng.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                    eng.on
                      ? "bg-success-container text-on-success-container"
                      : "bg-light-surface-container text-light-on-surface-variant"
                  }`}
                >
                  {eng.on ? "Connected" : eng.note}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Custom API Key Override Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveCustomKeys({
            geminiKey: geminiDraft.trim(),
            psiKey: psiDraft.trim(),
            serperKey: serperDraft.trim(),
            dataForSeoLogin: dfsLoginDraft.trim(),
            dataForSeoPassword: dfsPassDraft.trim(),
            oprKey: oprDraft.trim(),
          });
        }}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4"
      >
        <div>
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Enterprise SEO Data Provider Connectors
          </h2>
          <p className="text-body-sm text-light-on-surface-variant">
            Plug in optional SEO data provider keys below (or set them in Vercel Environment Variables) to unlock exact Google Ads search volumes, exact Google SERP rankings, and Common Crawl Open PageRank authority.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              Serper.dev API Key (Exact Google SERP — 2,500 free)
            </label>
            <input
              type="password"
              value={serperDraft}
              onChange={(e) => setSerperDraft(e.target.value)}
              placeholder="SERPER_API_KEY..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              Open PageRank API Key (Free Domain Authority)
            </label>
            <input
              type="password"
              value={oprDraft}
              onChange={(e) => setOprDraft(e.target.value)}
              placeholder="OPENPAGERANK_API_KEY..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              DataForSEO Login (Exact Google Ads Vol &amp; CPC)
            </label>
            <input
              type="text"
              value={dfsLoginDraft}
              onChange={(e) => setDfsLoginDraft(e.target.value)}
              placeholder="DATAFORSEO_LOGIN email..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              DataForSEO Password
            </label>
            <input
              type="password"
              value={dfsPassDraft}
              onChange={(e) => setDfsPassDraft(e.target.value)}
              placeholder="DATAFORSEO_PASSWORD..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              Custom Gemini API Key (Optional Server Override)
            </label>
            <input
              type="password"
              value={geminiDraft}
              onChange={(e) => setGeminiDraft(e.target.value)}
              placeholder="Leave blank to use server GEMINI_API_KEY..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              Google PageSpeed Insights Key (Optional Quota)
            </label>
            <input
              type="password"
              value={psiDraft}
              onChange={(e) => setPsiDraft(e.target.value)}
              placeholder="PAGESPEED_API_KEY..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-body-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            Save &amp; Verify Connectors
          </button>
          {geminiDraft || psiDraft || serperDraft || dfsLoginDraft || oprDraft ? (
            <button
              type="button"
              onClick={() => {
                setGeminiDraft("");
                setPsiDraft("");
                setSerperDraft("");
                setDfsLoginDraft("");
                setDfsPassDraft("");
                setOprDraft("");
                onSaveCustomKeys({
                  geminiKey: "",
                  psiKey: "",
                  serperKey: "",
                  dataForSeoLogin: "",
                  dataForSeoPassword: "",
                  oprKey: "",
                });
              }}
              className="px-3 py-2 rounded text-light-on-surface-variant hover:text-light-error font-label text-label-sm cursor-pointer"
            >
              Clear All Browser Keys
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
