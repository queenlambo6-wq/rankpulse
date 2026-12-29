"use client";

import React, { useMemo, useState } from "react";
import type {
  AuditIssue,
  DomainProfile,
  IssueSeverity,
  SiteAuditResult,
  SpeedCheckResult,
} from "@/types/seo";

function sevBadgeClass(sev: IssueSeverity): string {
  switch (sev) {
    case "Critical":
      return "bg-light-error-container text-light-on-error-container";
    case "Warning":
      return "bg-warning-container text-on-warning-container";
    case "Notice":
    default:
      return "bg-info-container text-on-info-container";
  }
}

interface WebsiteAuditViewProps {
  audit: SiteAuditResult;
  loading: boolean;
  onRunAuditUrl: (url: string) => void;
  onToggleResolveIssue: (issueId: string) => void;
  customApiHeaders: Record<string, string>;
  onToast: (msg: string) => void;
}

export function WebsiteAuditView({
  audit,
  loading,
  onRunAuditUrl,
  onToggleResolveIssue,
  customApiHeaders,
  onToast,
}: WebsiteAuditViewProps) {
  const [urlInput, setUrlInput] = useState(audit.targetUrl);
  const [activeSev, setActiveSev] = useState<"all" | IssueSeverity>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(audit.issues[0]?.id || "");
  const [generatingFix, setGeneratingFix] = useState(false);
  const [aiCodeFix, setAiCodeFix] = useState<Record<string, string>>({});

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return audit.issues.filter((iss) => {
      if (activeSev !== "all" && iss.severity !== activeSev) return false;
      if (q && !iss.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [audit.issues, activeSev, searchQuery]);

  const selectedIssue: AuditIssue | undefined =
    audit.issues.find((i) => i.id === selectedId) || filteredIssues[0] || audit.issues[0];

  const circumference = 201.06;
  const strokeOffset = Number(
    (circumference * (1 - Math.min(100, Math.max(0, audit.healthScore)) / 100)).toFixed(1)
  );

  const handleGenerateAiFix = async (issue: AuditIssue) => {
    setGeneratingFix(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...customApiHeaders,
        },
        body: JSON.stringify({
          mode: "fix",
          keyword: audit.domain,
          url: audit.targetUrl,
          issueTitle: `${issue.title} — ${issue.fix}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not generate code fix.");
      const snippet =
        data.codeSnippet ||
        `${data.summary}\n\nRecommended Title: ${data.recommendedTitle}\nRecommended Meta: ${data.recommendedMeta}`;
      setAiCodeFix((prev) => ({ ...prev, [issue.id]: snippet }));
      onToast("Generated tailored AI technical fix snippet");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "AI fix generation failed");
    } finally {
      setGeneratingFix(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Audit URL & Action Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">Website Audit</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                audit.source === "live"
                  ? "bg-success-container text-on-success-container"
                  : "bg-info-container text-on-info-container"
              }`}
            >
              {audit.source === "live" ? "Live HTTP Crawl" : "Sample Baseline"}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Technical SEO crawl diagnostics for{" "}
            <span className="font-mono text-mono-sm text-light-primary">{audit.targetUrl}</span> •{" "}
            {audit.urlsAnalyzed.toLocaleString()} URLs analyzed • {audit.crawledAt}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (urlInput.trim()) onRunAuditUrl(urlInput.trim());
          }}
          className="flex flex-wrap items-center gap-3 shrink-0"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com"
            aria-label="Website URL to audit"
            className="w-64 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm font-mono text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {loading ? "hourglass_top" : "refresh"}
            </span>
            <span className="font-label text-label-lg">
              {loading ? "Crawling Live..." : "Run Live Audit"}
            </span>
          </button>
        </form>
      </section>

      {/* AI Executive Summary if live crawled */}
      {audit.aiExecutiveSummary ? (
        <section className="bg-light-secondary-container/45 border border-light-outline-variant rounded-md p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] text-light-primary mt-0.5">
            auto_awesome
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-surface">
              AI Technical SEO Executive Summary
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {audit.aiExecutiveSummary}
            </p>
          </div>
        </section>
      ) : null}

      {/* Live Crawl Snapshot Telemetry Bar */}
      {audit.snapshot ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-body-sm">
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              HTTP Status
            </span>
            <span className="font-mono text-mono-sm font-semibold text-success">
              {audit.snapshot.statusCode} ({audit.snapshot.responseTimeMs}ms)
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Title Length
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.titleLength} chars
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Meta Desc
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.metaDescriptionLength} chars
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Headings
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              H1: {audit.snapshot.h1Count} • H2: {audit.snapshot.h2Count}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Word Count
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.wordCount.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Images / Missing Alt
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.imageCount} / {audit.snapshot.imagesMissingAlt}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              robots.txt / Sitemap
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.hasRobotsTxt ? "Yes" : "No"} /{" "}
              {audit.snapshot.hasSitemapXml ? "Yes" : "No"}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              JSON-LD Schema
            </span>
            <span className="font-mono text-mono-sm text-light-primary truncate block">
              {audit.snapshot.schemaTypes.join(", ") || "None"}
            </span>
          </div>
        </section>
      ) : null}

      {/* Health Score + Severity Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex items-center gap-4 h-full">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
              <circle cx="40" cy="40" r="32" fill="none" stroke="#ECEEF4" strokeWidth="8" />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke={audit.healthScore >= 80 ? "#15803D" : audit.healthScore >= 60 ? "#B45309" : "#BA1A1A"}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
              />
            </svg>
            <span className="absolute font-headline text-title-md text-light-on-surface tabular-nums">
              {audit.healthScore}%
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Site Health Score
            </h2>
            <span className="font-label text-label-sm text-success">
              {audit.passedChecks} checks passed
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Critical Errors
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-error">error</span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {audit.criticalCount}
            </p>
            <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
              Fix Priority
            </span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant">
            Broken links, HTTPS &amp; crawl blockers
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">Warnings</h2>
            <span className="material-symbols-outlined text-[20px] text-warning">warning</span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {audit.warningCount}
            </p>
            <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
              Moderate
            </span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant">
            Titles, missing meta &amp; redirects
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <header className="flex items-center justify-between">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">Notices</h2>
            <span className="material-symbols-outlined text-[20px] text-info">info</span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {audit.noticeCount}
            </p>
            <span className="px-2 py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
              Advisory
            </span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant">
            Alt text, canonicals &amp; schema hints
          </p>
        </article>
      </section>

      {/* Issues Table + Fix Inspector Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Issues List (7 cols) */}
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
          <header className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(["all", "Critical", "Warning", "Notice"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setActiveSev(sev)}
                  className={`px-3 py-1 rounded font-label text-label-sm cursor-pointer transition-colors duration-state-change ${
                    activeSev === sev
                      ? "bg-light-secondary-container text-light-on-secondary-container"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-low"
                  }`}
                >
                  {sev === "all" ? "All Issues" : `${sev}s`}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter issues..."
              aria-label="Filter audit issues"
              className="w-48 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </header>

          {filteredIssues.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                      Severity
                    </th>
                    <th className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                      Technical Issue
                    </th>
                    <th className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                      Items
                    </th>
                    <th className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-sm">
                  {filteredIssues.map((iss) => {
                    const isSelected = selectedIssue?.id === iss.id;
                    return (
                      <tr
                        key={iss.id}
                        onClick={() => setSelectedId(iss.id)}
                        className={`cursor-pointer transition-colors duration-state-change ${
                          isSelected
                            ? "bg-light-secondary-container/35"
                            : "hover:bg-light-surface-container-low"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${sevBadgeClass(
                              iss.severity
                            )}`}
                          >
                            {iss.severity}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 font-semibold ${
                            iss.resolved
                              ? "line-through text-light-on-surface-variant"
                              : "text-light-on-surface"
                          }`}
                        >
                          {iss.title}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">
                          {iss.affectedCount}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleResolveIssue(iss.id);
                            }}
                            className={`px-2.5 py-1 rounded border font-label text-label-sm cursor-pointer ${
                              iss.resolved
                                ? "bg-success-container text-on-success-container border-success"
                                : "border-light-outline-variant hover:border-light-primary"
                            }`}
                          >
                            {iss.resolved ? "Resolved" : "Mark Resolved"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
              No technical SEO issues found in this filter!
            </div>
          )}
        </article>

        {/* Issue Inspector & Recommended Fix (5 cols) */}
        <aside className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          {selectedIssue ? (
            <>
              <header className="flex items-start justify-between gap-2 pb-3 border-b border-light-outline-variant">
                <div className="flex flex-col gap-1">
                  <span
                    className={`self-start px-2.5 py-0.5 rounded-full font-label text-label-sm ${sevBadgeClass(
                      selectedIssue.severity
                    )}`}
                  >
                    {selectedIssue.severity}
                  </span>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    {selectedIssue.title}
                  </h2>
                </div>
              </header>

              <div className="flex flex-col gap-1.5">
                <h3 className="font-label text-label-lg text-light-on-surface">Recommended Fix</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedIssue.fix}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-label text-label-lg text-light-on-surface">
                  Affected Elements / URLs
                </h3>
                <ul className="bg-light-surface-container-low border border-light-outline-variant rounded p-3 flex flex-col gap-1.5 font-mono text-mono-sm text-light-primary max-h-40 overflow-y-auto">
                  {selectedIssue.urls.map((u, idx) => (
                    <li key={idx} className="break-all">
                      {u}
                    </li>
                  ))}
                </ul>
              </div>

              {aiCodeFix[selectedIssue.id] ? (
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-label text-label-lg text-light-primary">
                    AI Implementation Snippet
                  </h3>
                  <pre className="bg-light-inverse-surface text-light-inverse-on-surface rounded p-3 font-mono text-mono-sm overflow-x-auto whitespace-pre-wrap">
                    {aiCodeFix[selectedIssue.id]}
                  </pre>
                </div>
              ) : null}

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={generatingFix}
                  onClick={() => handleGenerateAiFix(selectedIssue)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-surface-variant font-label text-label-lg cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                  <span>{generatingFix ? "Generating..." : "AI Code Fix"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleResolveIssue(selectedIssue.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">check</span>
                  <span>
                    {selectedIssue.resolved ? "Reopen Issue" : "Mark Issue as Resolved"}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <p className="text-body-sm text-light-on-surface-variant">
              Select an issue row to inspect remediation steps.
            </p>
          )}
        </aside>
      </section>

      {/* Real RDAP Domain Age & DNS Telemetry */}
      {audit.telemetry ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-3 text-body-sm">
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Domain Age (RDAP)
            </span>
            <span className="font-mono text-mono-sm font-semibold text-light-on-surface">
              {audit.telemetry.domainAgeYears !== null
                ? `${audit.telemetry.domainAgeYears} yrs (${audit.telemetry.domainCreatedAt})`
                : "Unavailable"}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Registrar
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface truncate block">
              {audit.telemetry.registrar || "Privacy / Hidden"}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              IPv4 / IPv6 DNS
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.telemetry.ipAddresses[0] || "Resolved"} • IPv6:{" "}
              {audit.telemetry.hasIpv6 ? "Yes" : "No"}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Email Auth (SPF / DMARC)
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              SPF: {audit.telemetry.hasSpf ? "Pass" : "Missing"} • DMARC:{" "}
              {audit.telemetry.hasDmarc ? "Pass" : "Missing"}
            </span>
          </div>
          <div>
            <span className="text-label-sm font-label text-light-on-surface-variant block">
              Measured Open PageRank
            </span>
            <span className="font-mono text-mono-sm font-semibold text-light-primary">
              {audit.telemetry.openPageRank !== null
                ? `${audit.telemetry.openPageRank}/100 (Rank #${audit.telemetry.openPageRankGlobalRank || "—"})`
                : "Connect free OPR key"}
            </span>
          </div>
        </section>
      ) : null}

      {/* Multi-Page Crawled URLs Breakdown Table */}
      {audit.crawledPages && audit.crawledPages.length > 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Multi-Page Crawl Breakdown ({audit.crawledPages.length} Live Pages)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Real per-URL HTTP status, latency, word count, title length, canonicals, and structured data.
              </p>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Crawled URL
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    Status
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    TTFB
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    Words
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    Title / Meta
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    H1 / Canon.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {audit.crawledPages.map((pg) => (
                  <tr key={pg.url} className="hover:bg-light-surface-container-low">
                    <td className="px-4 py-3">
                      <span className="font-mono text-mono-sm text-light-primary block break-all">
                        {pg.url}
                      </span>
                      <span className="text-label-sm text-light-on-surface-variant truncate block max-w-md">
                        {pg.title || "(missing title)"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                          pg.statusCode >= 200 && pg.statusCode < 300
                            ? "bg-success-container text-on-success-container"
                            : "bg-light-error-container text-light-on-error-container"
                        }`}
                      >
                        {pg.statusCode || "ERR"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-light-on-surface-variant">
                      {pg.responseTimeMs} ms
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {pg.wordCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-light-on-surface-variant">
                      {pg.titleLength}c / {pg.metaDescriptionLength}c
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      H1:{pg.h1Count} • {pg.hasCanonical ? "✓" : "✗"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

interface WritingAndContentViewProps {
  mode: "writing-assistant" | "content-analyzer" | "on-page-seo" | "technical-seo";
  initialKeyword: string;
  activeDomain: string;
  audit: SiteAuditResult;
  customApiHeaders: Record<string, string>;
  onToast: (msg: string) => void;
}

export function WritingAndContentView({
  mode,
  initialKeyword,
  activeDomain,
  audit,
  customApiHeaders,
  onToast,
}: WritingAndContentViewProps) {
  const [keyword, setKeyword] = useState(initialKeyword || "free seo audit tool");
  const [targetUrl, setTargetUrl] = useState(`https://${activeDomain}`);
  const [draft, setDraft] = useState(
    `Technical SEO auditing ensures search engine crawlers can efficiently discover, render, and index your most valuable pages. Use an automated free seo audit tool to validate HTTP status codes, canonical tags, JSON-LD structured data, and Core Web Vitals.`
  );
  const [loading, setLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    headline: string;
    score: number;
    summary: string;
    recommendedTitle: string;
    recommendedMeta: string;
    outline: string[];
    semanticKeywords: string[];
    actionItems: string[];
    codeSnippet?: string;
  } | null>(null);

  // Instant deterministic content analyzer metrics
  const localStats = useMemo(() => {
    const words = draft.trim() ? draft.trim().split(/\s+/) : [];
    const wordCount = words.length;
    const sentences = draft.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
    const kwLower = keyword.trim().toLowerCase();
    const matches = kwLower
      ? (draft.toLowerCase().match(new RegExp(kwLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || [])
          .length
      : 0;
    const density = wordCount > 0 ? Number(((matches / wordCount) * 100).toFixed(2)) : 0;
    const avgWordsPerSentence = Number((wordCount / sentences).toFixed(1));
    const localScore = Math.min(
      98,
      Math.max(
        35,
        55 +
          (matches > 0 ? 20 : 0) +
          (wordCount >= 120 ? 15 : Math.round(wordCount / 10)) -
          (avgWordsPerSentence > 26 ? 10 : 0)
      )
    );
    return { wordCount, matches, density, avgWordsPerSentence, localScore };
  }, [draft, keyword]);

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const apiMode =
        mode === "writing-assistant"
          ? "brief"
          : mode === "on-page-seo" || mode === "technical-seo"
          ? "onpage"
          : "optimize";
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...customApiHeaders,
        },
        body: JSON.stringify({
          mode: apiMode,
          keyword,
          url: targetUrl,
          content: draft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "AI SEO analysis failed");
      setAiResult(data);
      onToast("Completed live AI SEO analysis");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to run AI SEO Assistant");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          {mode === "writing-assistant"
            ? "SEO Writing Assistant"
            : mode === "content-analyzer"
            ? "Content SEO Analyzer"
            : mode === "technical-seo"
            ? "Technical SEO Inspector"
            : "On-Page SEO Checker"}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Generate AI content briefs, evaluate keyword density &amp; readability, and produce ready-to-ship title, meta, and schema optimizations.
        </p>
      </section>

      {mode === "technical-seo" && audit.snapshot ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-body-sm">
          <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Canonical Tag
            </span>
            <span className="font-mono text-mono-sm text-light-primary break-all">
              {audit.snapshot.canonical || "Missing canonical"}
            </span>
          </div>
          <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Meta Robots &amp; Viewport
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              robots: {audit.snapshot.robotsMeta || "index, follow (default)"} • viewport:{" "}
              {audit.snapshot.viewport ? "Configured" : "Missing"}
            </span>
          </div>
          <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Internal / External Links Discovered
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface">
              {audit.snapshot.internalLinks.length} internal • {audit.snapshot.externalLinks.length}{" "}
              external
            </span>
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <form
          onSubmit={handleRunAi}
          className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-label-lg text-light-on-surface">
                Target Primary Keyword
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="font-label text-label-lg text-light-on-surface">
                Target Page URL
              </label>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-mono text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-label text-label-lg text-light-on-surface">
              Draft Copy / Page Content to Score &amp; Optimize
            </label>
            <textarea
              rows={9}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none"
            />
          </div>

          {/* Live Local Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-light-outline-variant text-body-sm">
            <div>
              <span className="text-light-on-surface-variant block">Live Content Score</span>
              <span className="font-headline text-headline-sm text-light-primary tabular-nums">
                {aiResult?.score ?? localStats.localScore}/100
              </span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Word Count</span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {localStats.wordCount}
              </span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Keyword Matches</span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {localStats.matches} ({localStats.density}%)
              </span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block">Avg. Sentence</span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {localStats.avgWordsPerSentence} wds
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="self-start inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {loading ? "hourglass_top" : "auto_awesome"}
            </span>
            <span>
              {loading ? "Generating AI Brief & Recommendations..." : "Generate AI SEO Brief & Fixes"}
            </span>
          </button>
        </form>

        {/* AI Output Panel */}
        <aside className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          {aiResult ? (
            <>
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  {aiResult.headline}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  Score {aiResult.score}/100
                </span>
              </div>
              <p className="text-body-sm text-light-on-surface-variant">{aiResult.summary}</p>

              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2 text-body-sm">
                <div>
                  <span className="font-label text-label-sm text-light-primary block">
                    Recommended Title Tag ({aiResult.recommendedTitle.length} chars)
                  </span>
                  <span className="font-semibold text-light-on-surface">
                    {aiResult.recommendedTitle}
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-primary block">
                    Recommended Meta Description ({aiResult.recommendedMeta.length} chars)
                  </span>
                  <span className="text-light-on-surface">{aiResult.recommendedMeta}</span>
                </div>
              </div>

              <div>
                <span className="font-label text-label-lg text-light-on-surface block mb-1.5">
                  Semantic Entities to Include
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.semanticKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-label text-label-lg text-light-on-surface block mb-1.5">
                  Recommended Heading Outline
                </span>
                <ul className="text-body-sm text-light-on-surface-variant flex flex-col gap-1">
                  {aiResult.outline.map((item, idx) => (
                    <li key={idx} className="font-mono text-mono-sm text-light-on-surface">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {aiResult.codeSnippet ? (
                <pre className="bg-light-inverse-surface text-light-inverse-on-surface rounded p-3 font-mono text-mono-sm overflow-x-auto whitespace-pre-wrap">
                  {aiResult.codeSnippet}
                </pre>
              ) : null}
            </>
          ) : (
            <div className="py-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[32px] text-light-primary">
                auto_awesome
              </span>
              <p className="font-title text-title-md text-light-on-surface">
                AI SEO Strategist Ready
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Click &ldquo;Generate AI SEO Brief &amp; Fixes&rdquo; to produce a tailored content outline, semantic LSI terms, and optimized meta tags using your API key.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

interface SpeedCheckerViewProps {
  activeDomain: string;
  customApiHeaders: Record<string, string>;
  onToast: (msg: string) => void;
}

export function SpeedCheckerView({
  activeDomain,
  customApiHeaders,
  onToast,
}: SpeedCheckerViewProps) {
  const [url, setUrl] = useState(`https://${activeDomain}`);
  const [strategy, setStrategy] = useState<"desktop" | "mobile">("desktop");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SpeedCheckResult | null>(null);

  const runCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/speed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...customApiHeaders,
        },
        body: JSON.stringify({ url, strategy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Speed test failed");
      setResult(data);
      onToast(`Completed ${strategy} Core Web Vitals benchmark`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Speed check failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Website Speed &amp; Core Web Vitals
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Benchmark live LCP, CLS, TBT/INP, FCP, and TTFB performance on any public URL.
          </p>
        </div>

        <form onSubmit={runCheck} className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://vercel.com"
            className="w-64 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
          />
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as "desktop" | "mobile")}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface"
          >
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {loading ? "hourglass_top" : "bolt"}
            </span>
            <span>{loading ? "Testing Live..." : "Run Speed Test"}</span>
          </button>
        </form>
      </section>

      {result ? (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Performance", score: result.performanceScore },
              { label: "SEO Score", score: result.seoScore },
              { label: "Accessibility", score: result.accessibilityScore },
              { label: "Best Practices", score: result.bestPracticesScore },
            ].map((c) => (
              <div
                key={c.label}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-1"
              >
                <span className="font-label text-label-lg text-light-on-surface-variant">
                  {c.label}
                </span>
                <span
                  className={`font-headline text-headline-lg tabular-nums ${
                    c.score >= 90
                      ? "text-success"
                      : c.score >= 55
                      ? "text-warning"
                      : "text-light-error"
                  }`}
                >
                  {c.score} / 100
                </span>
              </div>
            ))}
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: "Largest Contentful Paint (LCP)", val: result.lcp },
              { label: "Cumulative Layout Shift (CLS)", val: result.cls },
              { label: "Total Blocking Time (TBT)", val: result.inpOrTbt },
              { label: "First Contentful Paint (FCP)", val: result.fcp },
              { label: "Server Response (TTFB)", val: result.ttfb },
            ].map((m) => (
              <div key={m.label} className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <span className="font-label text-label-sm text-light-on-surface-variant block">
                  {m.label}
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {m.val}
                </span>
              </div>
            ))}
          </section>

          {result.opportunities.length > 0 ? (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Optimization Opportunities
              </h2>
              <ul className="divide-y divide-light-outline-variant text-body-sm">
                {result.opportunities.map((opp, idx) => (
                  <li key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-light-on-surface block">{opp.title}</span>
                      <span className="text-light-on-surface-variant">{opp.description}</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
                      {opp.savings}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[36px] text-light-primary">bolt</span>
          <p className="font-title text-title-md text-light-on-surface">
            Ready to measure live Core Web Vitals
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Enter any live website URL above and click &ldquo;Run Speed Test&rdquo; to benchmark via Google PageSpeed Insights &amp; HTTP TTFB probes.
          </p>
        </section>
      )}
    </div>
  );
}

interface VerifiedBacklinkItem {
  sourceDomain: string;
  sourceUrl: string;
  targetUrl: string;
  anchorText: string;
  relType: "Dofollow" | "Nofollow" | "UGC" | "Sponsored";
  domainRating: number;
  httpStatus: number;
  verified: boolean;
  discoverySource: string;
  firstSeen: string;
}

interface LinksAndCompetitorsViewProps {
  mode: "backlink-checker" | "backlink-analytics" | "competitor-analysis";
  profile: DomainProfile;
  analyzing: boolean;
  onAnalyzeLiveDomain: (domain: string) => void;
  customApiHeaders: Record<string, string>;
  onToast: (msg: string) => void;
}

export function LinksAndCompetitorsView({
  mode,
  profile,
  analyzing,
  onAnalyzeLiveDomain,
  customApiHeaders,
  onToast,
}: LinksAndCompetitorsViewProps) {
  const [domainInput, setDomainInput] = useState(profile.domain);
  const [fetchingIntel, setFetchingIntel] = useState(false);
  const [verifyingUrl, setVerifyingUrl] = useState<string | null>(null);
  const [relFilter, setRelFilter] = useState<"all" | "verified" | "Dofollow" | "Nofollow" | "UGC">("all");
  const [intel, setIntel] = useState<{
    domain: string;
    accuracyTier: string;
    verifiedCount: number;
    referringBacklinks: VerifiedBacklinkItem[];
    anchorDistribution: Array<{ anchor: string; share: number }>;
    keywordGaps: Array<{
      keyword: string;
      competitorDomain: string;
      competitorPos: number;
      yourPos: string;
      volume: number;
      kd: number;
    }>;
  } | null>(null);

  const handleAnalyzeAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = domainInput.trim();
    if (!target) return;
    onAnalyzeLiveDomain(target);
    setFetchingIntel(true);
    try {
      const res = await fetch("/api/backlinks", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...customApiHeaders },
        body: JSON.stringify({ domain: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Backlink analysis failed");
      setIntel(data);
      onToast(
        `Found ${data.referringBacklinks?.length || 0} real backlinks (${data.verifiedCount || 0} verified live) for ${data.domain}`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Backlink lookup failed");
    } finally {
      setFetchingIntel(false);
    }
  };

  const handleVerifySingle = async (row: VerifiedBacklinkItem) => {
    if (!intel) return;
    setVerifyingUrl(row.sourceUrl);
    try {
      const res = await fetch("/api/backlinks/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceUrl: row.sourceUrl, targetDomain: intel.domain }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Verification failed");
      setIntel((prev) =>
        prev
          ? {
              ...prev,
              referringBacklinks: prev.referringBacklinks.map((item) =>
                item.sourceUrl === row.sourceUrl
                  ? {
                      ...item,
                      verified: Boolean(data.verified),
                      httpStatus: Number(data.httpStatus || item.httpStatus),
                      anchorText: data.verified && data.anchorText ? data.anchorText : item.anchorText,
                      targetUrl: data.verified && data.targetUrl ? data.targetUrl : item.targetUrl,
                      relType: data.verified && data.relType ? data.relType : item.relType,
                    }
                  : item
              ),
            }
          : prev
      );
      onToast(
        data.verified
          ? `Confirmed live <a href> link on ${row.sourceDomain} (${data.relType})`
          : `Checked ${row.sourceDomain} (HTTP ${data.httpStatus || "ERR"}) — click link to inspect`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Live verification failed");
    } finally {
      setVerifyingUrl(null);
    }
  };

  const filteredBacklinks = useMemo(() => {
    if (!intel) return [];
    return intel.referringBacklinks.filter((b) => {
      if (relFilter === "verified") return b.verified;
      if (relFilter !== "all") return b.relType === relFilter;
      return true;
    });
  }, [intel, relFilter]);

  const exportBacklinksCsv = () => {
    if (!intel) return;
    const header = "SourceDomain,SourceURL,TargetURL,AnchorText,RelType,DR,HTTPStatus,Verified,DiscoverySource";
    const lines = filteredBacklinks.map(
      (b) =>
        `"${b.sourceDomain}","${b.sourceUrl}","${b.targetUrl}","${b.anchorText.replace(/"/g, '""')}","${
          b.relType
        }",${b.domainRating},${b.httpStatus},${b.verified},"${b.discoverySource}"`
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rankpulse-backlinks-${intel.domain}.csv`;
    a.click();
    onToast(`Exported ${filteredBacklinks.length} verified backlinks to CSV`);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {mode === "backlink-checker"
                ? "Backlink Checker"
                : mode === "backlink-analytics"
                ? "Backlink Analytics"
                : "Competitor Gap Analysis"}
            </h1>
            {intel ? (
              <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                {intel.accuracyTier}
              </span>
            ) : null}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Discover and verify real clickable referring pages, exact anchor texts, Dofollow/Nofollow/UGC attributes, and Domain Rating for{" "}
            <span className="font-mono text-mono-sm text-light-primary">{profile.domain}</span>.
          </p>
        </div>

        <form onSubmit={handleAnalyzeAll} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="Analyze any domain (e.g. vercel.com)..."
            className="w-64 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-body-sm text-light-on-surface"
          />
          <button
            type="submit"
            disabled={analyzing || fetchingIntel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">
              {analyzing || fetchingIntel ? "hourglass_top" : "link"}
            </span>
            <span>{analyzing || fetchingIntel ? "Verifying Backlinks..." : "Check Real Backlinks"}</span>
          </button>
        </form>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Domain Rating / Authority
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {profile.authorityScore} / 100
          </p>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Verified Live Backlinks
          </span>
          <p className="font-headline text-headline-lg text-success tabular-nums mt-1">
            {intel ? `${intel.verifiedCount} / ${intel.referringBacklinks.length}` : profile.totalBacklinks}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Referring Domains
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {profile.referringDomains.toLocaleString()}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Dofollow Share
          </span>
          <p className="font-headline text-headline-lg text-light-primary tabular-nums mt-1">
            {profile.dofollowRatio}%
          </p>
        </div>
      </section>

      {intel ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
            <header className="px-5 py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Clickable Verified Backlinks — {intel.domain}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Click any Source or Target URL to open and verify the live link directly in your browser.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={relFilter}
                  onChange={(e) =>
                    setRelFilter(e.target.value as "all" | "verified" | "Dofollow" | "Nofollow" | "UGC")
                  }
                  className="px-2.5 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
                >
                  <option value="all">All Links ({intel.referringBacklinks.length})</option>
                  <option value="verified">Verified Live Only</option>
                  <option value="Dofollow">Dofollow</option>
                  <option value="Nofollow">Nofollow</option>
                  <option value="UGC">UGC</option>
                </select>
                <button
                  type="button"
                  onClick={exportBacklinksCsv}
                  className="px-3 py-1.5 rounded border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer"
                >
                  Export CSV
                </button>
              </div>
            </header>

            {filteredBacklinks.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Referring Page (Click to Verify)
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Anchor &amp; Target URL
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                        Link Type
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                        DR
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                        Check
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant text-body-sm">
                    {filteredBacklinks.map((b, i) => (
                      <tr key={`${b.sourceUrl}-${i}`} className="hover:bg-light-surface-container-low">
                        <td className="px-4 py-3.5 max-w-[260px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-light-on-surface">
                              {b.sourceDomain}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant font-label text-[11px]">
                              {b.discoverySource}
                            </span>
                          </div>
                          <a
                            href={b.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-primary hover:underline break-all mt-0.5"
                          >
                            <span>{b.sourceUrl}</span>
                            <span className="material-symbols-outlined text-[14px] shrink-0">
                              open_in_new
                            </span>
                          </a>
                        </td>
                        <td className="px-4 py-3.5 max-w-[240px]">
                          <span className="font-semibold text-light-on-surface block truncate" title={b.anchorText}>
                            &ldquo;{b.anchorText}&rdquo;
                          </span>
                          <a
                            href={b.targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-on-surface-variant hover:text-light-primary hover:underline break-all mt-0.5"
                          >
                            <span>→ {b.targetUrl}</span>
                          </a>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                                b.relType === "Dofollow"
                                  ? "bg-success-container text-on-success-container"
                                  : b.relType === "UGC"
                                  ? "bg-info-container text-on-info-container"
                                  : "bg-light-surface-container text-light-on-surface-variant"
                              }`}
                            >
                              {b.relType}
                            </span>
                            {b.verified ? (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-label text-success">
                                <span className="material-symbols-outlined text-[13px]">verified</span>
                                Verified Live
                              </span>
                            ) : (
                              <span className="text-[11px] font-label text-light-on-surface-variant">
                                Citation (HTTP {b.httpStatus || "—"})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                          {b.domainRating}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={verifyingUrl === b.sourceUrl}
                            onClick={() => handleVerifySingle(b)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant hover:border-light-primary font-label text-label-sm cursor-pointer disabled:opacity-50"
                          >
                            {verifyingUrl === b.sourceUrl ? "Checking..." : "Re-Verify"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-body-sm text-light-on-surface-variant">
                No public index backlinks matched this filter. Connect a <strong>DataForSEO</strong> account in Settings for full trillion-link backlink index coverage.
              </div>
            )}
          </section>

          <section className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Measured Anchor Text Distribution
            </h2>
            {intel.anchorDistribution.length > 0 ? (
              intel.anchorDistribution.map((a) => (
                <div key={a.anchor} className="flex flex-col gap-1 text-body-sm">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold truncate">{a.anchor}</span>
                    <span className="tabular-nums text-light-on-surface-variant shrink-0">
                      {a.share}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-light-primary"
                      style={{ width: `${Math.min(100, a.share)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-body-sm text-light-on-surface-variant">
                Run a live backlink check to calculate anchor text shares.
              </p>
            )}
          </section>
        </div>
      ) : (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-8 text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[34px] text-light-primary">link</span>
          <p className="font-title text-title-md text-light-on-surface">
            Click &ldquo;Check Real Backlinks&rdquo; to discover &amp; verify live clickable backlinks
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-lg">
            Queries Wikipedia citations, Hacker News, Reddit, Serper Google Index, and DataForSEO (if connected), then inspects live HTML <code className="font-mono">&lt;a href&gt;</code> tags to confirm real anchor text and Dofollow/Nofollow status.
          </p>
        </section>
      )}

      {intel && intel.keywordGaps.length > 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <header className="px-5 py-4 border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Missing Competitor Keyword Gaps
            </h2>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Missing Keyword Opportunity
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Competitor Ranking
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    Volume
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    KD %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {intel.keywordGaps.map((g, idx) => (
                  <tr key={idx} className="hover:bg-light-surface-container-low">
                    <td className="px-4 py-3 font-semibold text-light-primary">{g.keyword}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm">
                      {g.competitorDomain} (#{g.competitorPos})
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {g.volume.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{g.kd}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        <header className="px-5 py-4 border-b border-light-outline-variant">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Competitive Authority &amp; Keyword Overlap Matrix
          </h2>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                  Competitor Domain
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Authority Score
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Est. Organic Traffic
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Shared Keywords
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {profile.competitors.map((c) => (
                <tr
                  key={c.domain}
                  className={
                    c.isYou
                      ? "bg-light-secondary-container/30"
                      : "hover:bg-light-surface-container-low"
                  }
                >
                  <td className="px-4 py-3.5 font-mono text-mono-sm text-light-primary font-semibold">
                    {c.domain}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                    {c.authority}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{c.traffic}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-light-on-surface-variant">
                    {c.overlap}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
