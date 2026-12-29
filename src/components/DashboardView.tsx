"use client";

import React, { useMemo, useState } from "react";
import type { DomainProfile, KeywordIntent, NavSectionId } from "@/types/seo";

interface DashboardViewProps {
  mode: "seo-dashboard" | "overview" | "domain-overview";
  profile: DomainProfile;
  dateRange: "30d" | "90d" | "12m";
  analyzingDomain: boolean;
  onAnalyzeLiveDomain: (domain: string) => void;
  onRunAudit: () => void;
  onExportReport: () => void;
  onInspectKeyword: (keyword: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

function intentBadgeClass(intent: KeywordIntent): string {
  switch (intent) {
    case "Commercial":
      return "bg-info-container text-on-info-container";
    case "Transactional":
      return "bg-success-container text-on-success-container";
    case "Informational":
      return "bg-light-secondary-container text-light-on-secondary-container";
    case "Navigational":
    default:
      return "bg-light-surface-container text-light-on-surface";
  }
}

export function DashboardView({
  mode,
  profile,
  dateRange,
  analyzingDomain,
  onAnalyzeLiveDomain,
  onRunAudit,
  onExportReport,
  onInspectKeyword,
  onNavigate,
}: DashboardViewProps) {
  const [chartTab, setChartTab] = useState<"traffic" | "impressions" | "clicks">("traffic");
  const [liveInput, setLiveInput] = useState(profile.domain);

  const rangeMultiplier = dateRange === "30d" ? 1 : dateRange === "90d" ? 2.85 : 10.6;

  const activeSeries =
    chartTab === "traffic"
      ? profile.trafficSeries
      : chartTab === "impressions"
      ? profile.impressionsSeries
      : profile.clicksSeries;

  const chartGeometry = useMemo(() => {
    const xs = [55, 145, 235, 325, 415, 505, 595, 685];
    const maxVal = Math.max(...activeSeries, 100) * 1.08;
    const minVal = Math.min(...activeSeries) * 0.72;
    const span = Math.max(maxVal - minVal, 1);

    const points = activeSeries.map((v, i) => {
      const x = xs[i] ?? 55 + i * 90;
      const ratio = (v - minVal) / span;
      const y = Math.round(166 - ratio * 136);
      return { x, y, val: v };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
    const areaPath = `${linePath} L685,180 L55,180 Z`;

    const formatTick = (v: number) =>
      v >= 1_000_000
        ? `${(v / 1_000_000).toFixed(1)}M`
        : v >= 1000
        ? `${Math.round(v / 1000)}K`
        : String(Math.round(v));

    const yLabels = [
      formatTick(maxVal),
      formatTick(minVal + span * 0.66),
      formatTick(minVal + span * 0.33),
      formatTick(minVal),
    ];

    return { points, linePath, areaPath, yLabels };
  }, [activeSeries]);

  const totalDist =
    profile.distribution.top3 +
    profile.distribution.pos4_10 +
    profile.distribution.pos11_20 +
    profile.distribution.pos21_50 +
    profile.distribution.pos51_100;

  const pct = (n: number) => (totalDist > 0 ? ((n / totalDist) * 100).toFixed(1) : "0.0");

  const maxBacklinkBar = Math.max(
    ...profile.backlinkMonths.map((m) => Math.max(m.gained, m.lost)),
    100
  );

  const healthCircumference = 314.16;
  const healthOffset = Number(
    (healthCircumference * (1 - Math.min(100, Math.max(0, profile.healthScore)) / 100)).toFixed(1)
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome & Live Domain Action Header */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {mode === "overview"
                ? "Workspace Executive Overview"
                : mode === "domain-overview"
                ? "Domain Intelligence Overview"
                : "SEO Intelligence Dashboard"}
            </h1>
            <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary">
              {profile.domain}
            </span>
            {profile.source === "live" ? (
              <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Live Analyzed Domain
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                Sample Baseline
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {profile.source === "live" ? (
              <>
                Live technical crawl &amp; AI competitive intelligence for{" "}
                <strong className="font-semibold text-light-on-surface">{profile.domain}</strong>.
              </>
            ) : (
              <>
                SEO intelligence for{" "}
                <strong className="font-semibold text-light-on-surface">{profile.domain}</strong>.
                Enter any real domain below to run a live technical crawl &amp; AI domain analysis.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (liveInput.trim()) onAnalyzeLiveDomain(liveInput.trim());
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={liveInput}
              onChange={(e) => setLiveInput(e.target.value)}
              placeholder="Analyze live domain (e.g. vercel.com)"
              aria-label="Domain to analyze live"
              className="w-56 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm font-mono text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={analyzingDomain}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-surface-variant font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {analyzingDomain ? "hourglass_top" : "travel_explore"}
              </span>
              <span>{analyzingDomain ? "Analyzing..." : "Analyze Live"}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-lg">Export Report</span>
          </button>

          <button
            type="button"
            onClick={onRunAudit}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              play_arrow
            </span>
            <span className="font-label text-label-lg">Run Site Audit</span>
          </button>
        </div>
      </section>

      {/* Quick Suite Launcher Cards when on Overview */}
      {mode === "overview" ? (
        <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              id: "keyword-research" as NavSectionId,
              title: "AI Keyword Research",
              desc: "Live Google Suggest + Gemini KD%, CPC & clustering",
              icon: "manage_search",
            },
            {
              id: "website-audit" as NavSectionId,
              title: "Live Technical Crawler",
              desc: "Real HTTP/HTML audit, broken links, schema & AI fixes",
              icon: "fact_check",
            },
            {
              id: "serp-analysis" as NavSectionId,
              title: "SERP Competitor Intel",
              desc: "Top-10 organic ranking pages, authority & volume trends",
              icon: "troubleshoot",
            },
            {
              id: "writing-assistant" as NavSectionId,
              title: "SEO Writing Assistant",
              desc: "AI content briefs, semantic keywords & meta snippets",
              icon: "edit_note",
            },
          ].map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.id)}
              className="bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary rounded-md p-4 shadow-sm text-left flex items-start gap-3 transition-colors duration-state-change cursor-pointer"
            >
              <div className="w-9 h-9 rounded bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">{card.icon}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-md text-light-on-surface">{card.title}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {card.desc}
                </span>
              </div>
            </button>
          ))}
        </section>
      ) : null}

      {/* 8 Main Dashboard KPI Cards */}
      <section
        aria-label="Key SEO Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        {/* 1. Total Organic Traffic */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Total Organic Traffic
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              trending_up
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {Math.round(profile.organicTraffic * rangeMultiplier).toLocaleString()}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums shrink-0">
              {profile.trafficDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Est. visits ({dateRange === "30d" ? "30 days" : dateRange === "90d" ? "90 days" : "12 months"})
          </p>
        </article>

        {/* 2. Organic Keywords */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Organic Keywords
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              manage_search
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.organicKeywords.toLocaleString()}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.keywordsDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.top3Keywords.toLocaleString()} in Top 3 positions
          </p>
        </article>

        {/* 3. Authority Score */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Authority Score
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              verified
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.authorityScore}{" "}
              <span className="text-body-md font-body text-light-on-surface-variant">/ 100</span>
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.authorityDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.authorityScore >= 60 ? "Strong domain trust" : "Growing domain authority"}
          </p>
        </article>

        {/* 4. Total Backlinks */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Total Backlinks
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              link
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.totalBacklinks}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.backlinksDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.dofollowRatio}% dofollow links
          </p>
        </article>

        {/* 5. Referring Domains */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Referring Domains
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              hub
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.referringDomains.toLocaleString()}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.refDomainsDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.newRefDomainsMonth} new this month
          </p>
        </article>

        {/* 6. Avg. Keyword Position */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Avg. Keyword Position
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              leaderboard
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.avgPosition}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.avgPositionDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Across {profile.trackedKeywordsCount} tracked keywords
          </p>
        </article>

        {/* 7. Website Health Score */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Website Health Score
            </h2>
            <span className="material-symbols-outlined text-[20px] text-success" aria-hidden="true">
              health_and_safety
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.healthScore}%
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.healthDelta}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.urlsCrawled.toLocaleString()} URLs analyzed
          </p>
        </article>

        {/* 8. Technical SEO Issues */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3 h-full">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Technical SEO Issues
            </h2>
            <span className="material-symbols-outlined text-[20px] text-light-error" aria-hidden="true">
              error
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {profile.technicalIssues}
            </p>
            <span className="font-label text-label-sm text-light-on-error-container bg-light-error-container px-2 py-0.5 rounded-full tabular-nums">
              {profile.criticalIssues} Critical
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {profile.warningsCount} warnings to review
          </p>
        </article>
      </section>

      {/* Charts Row 1: Organic Traffic Trend + Keyword Ranking Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Organic Traffic Trend
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Estimated monthly organic {chartTab} progression
              </p>
            </div>
            <div
              className="inline-flex rounded bg-light-surface-container-low p-1 border border-light-outline-variant self-start"
              role="tablist"
              aria-label="Traffic metric"
            >
              {(["traffic", "impressions", "clicks"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setChartTab(tab)}
                  className={`px-3 py-1 rounded font-label text-label-sm capitalize cursor-pointer transition-colors duration-state-change ${
                    chartTab === tab
                      ? "bg-light-surface-container-lowest text-light-on-surface shadow-sm"
                      : "text-light-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </header>

          <div className="w-full">
            <svg
              viewBox="0 0 720 220"
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Organic traffic trend line chart"
            >
              <defs>
                <linearGradient id="trafficGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3525CD" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#3525CD" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <g stroke="#D5D8E4" strokeDasharray="3 3" strokeWidth="1">
                <line x1="45" y1="20" x2="700" y2="20" />
                <line x1="45" y1="70" x2="700" y2="70" />
                <line x1="45" y1="120" x2="700" y2="120" />
                <line x1="45" y1="170" x2="700" y2="170" />
              </g>
              <g fill="#464555" fontSize="11" fontFamily="Instrument Sans, sans-serif">
                <text x="0" y="24">
                  {chartGeometry.yLabels[0]}
                </text>
                <text x="0" y="74">
                  {chartGeometry.yLabels[1]}
                </text>
                <text x="0" y="124">
                  {chartGeometry.yLabels[2]}
                </text>
                <text x="0" y="174">
                  {chartGeometry.yLabels[3]}
                </text>
              </g>
              <path d={chartGeometry.areaPath} fill="url(#trafficGrad)" />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#3525CD"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <g fill="#FFFFFF" stroke="#3525CD" strokeWidth="2">
                {chartGeometry.points.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === chartGeometry.points.length - 1 ? 4.5 : 4}
                    fill={idx === chartGeometry.points.length - 1 ? "#3525CD" : "#FFFFFF"}
                  />
                ))}
              </g>
              <g
                fill="#464555"
                fontSize="11"
                fontFamily="Instrument Sans, sans-serif"
                textAnchor="middle"
              >
                {["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m, i) => (
                  <text key={m} x={55 + i * 90} y="202">
                    {m}
                  </text>
                ))}
              </g>
            </svg>
          </div>
        </article>

        {/* Keyword Ranking Distribution */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
          <header>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Keyword Distribution
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {totalDist.toLocaleString()} ranking keywords by SERP position
            </p>
          </header>
          <div className="flex flex-col gap-3.5">
            {[
              {
                label: "Top 3",
                count: profile.distribution.top3,
                barClass: "bg-light-primary",
              },
              {
                label: "Positions 4–10",
                count: profile.distribution.pos4_10,
                barClass: "bg-light-primary-container",
              },
              {
                label: "Positions 11–20",
                count: profile.distribution.pos11_20,
                barClass: "bg-light-secondary",
              },
              {
                label: "Positions 21–50",
                count: profile.distribution.pos21_50,
                barClass: "bg-info",
              },
              {
                label: "Positions 51–100",
                count: profile.distribution.pos51_100,
                barClass: "bg-light-outline",
              },
            ].map((row) => {
              const share = Number(pct(row.count));
              return (
                <div key={row.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-body-sm">
                    <span className="font-semibold text-light-on-surface">{row.label}</span>
                    <span className="text-light-on-surface-variant tabular-nums">
                      {row.count.toLocaleString()} ({share}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barClass}`}
                      style={{ width: `${Math.min(100, Math.max(8, share * 1.8))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Charts Row 2: Backlink Growth + Website Health Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <header className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Backlink Growth
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                New vs. lost referring domains over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-label-sm font-label">
              <span className="inline-flex items-center gap-1.5 text-light-on-surface">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-primary inline-block" />
                New
              </span>
              <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-error inline-block" />
                Lost
              </span>
            </div>
          </header>

          <div className="w-full">
            <svg
              viewBox="0 0 600 180"
              className="w-full h-44"
              role="img"
              aria-label="Backlink growth bar chart"
            >
              <g stroke="#D5D8E4" strokeDasharray="3 3" strokeWidth="1">
                <line x1="35" y1="20" x2="585" y2="20" />
                <line x1="35" y1="65" x2="585" y2="65" />
                <line x1="35" y1="110" x2="585" y2="110" />
                <line x1="35" y1="150" x2="585" y2="150" />
              </g>
              <g fill="#464555" fontSize="11" fontFamily="Instrument Sans, sans-serif">
                <text x="0" y="24">
                  {Math.round(maxBacklinkBar)}
                </text>
                <text x="0" y="69">
                  {Math.round(maxBacklinkBar * 0.66)}
                </text>
                <text x="0" y="114">
                  {Math.round(maxBacklinkBar * 0.33)}
                </text>
                <text x="12" y="154">
                  0
                </text>
              </g>
              <g>
                {profile.backlinkMonths.map((item, idx) => {
                  const baseX = 65 + idx * 90;
                  const hNew = Math.max(8, Math.round((item.gained / maxBacklinkBar) * 126));
                  const hLost = Math.max(6, Math.round((item.lost / maxBacklinkBar) * 126));
                  return (
                    <g key={item.month}>
                      <rect
                        x={baseX}
                        y={150 - hNew}
                        width="20"
                        height={hNew}
                        rx="4"
                        fill="#3525CD"
                      />
                      <rect
                        x={baseX + 24}
                        y={150 - hLost}
                        width="20"
                        height={hLost}
                        rx="4"
                        fill="#BA1A1A"
                        opacity="0.8"
                      />
                      <text
                        x={baseX + 22}
                        y="170"
                        fill="#464555"
                        fontSize="11"
                        fontFamily="Instrument Sans, sans-serif"
                        textAnchor="middle"
                      >
                        {item.month}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </article>

        {/* Website Health Overview */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Website Health Overview
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {profile.source === "live" ? "Live technical crawl" : "Last crawled Dec 28, 2026"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("website-audit")}
              className="font-label text-label-lg text-light-primary hover:underline cursor-pointer"
            >
              View Audit
            </button>
          </header>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 120 120"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={`Site health score ${profile.healthScore} percent`}
              >
                <circle cx="60" cy="60" r="50" fill="none" stroke="#ECEEF4" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke={profile.healthScore >= 80 ? "#15803D" : profile.healthScore >= 60 ? "#B45309" : "#BA1A1A"}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={healthCircumference}
                  strokeDashoffset={healthOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                  {profile.healthScore}%
                </span>
                <span
                  className={`font-label text-label-sm ${
                    profile.healthScore >= 80
                      ? "text-success"
                      : profile.healthScore >= 60
                      ? "text-warning"
                      : "text-light-error"
                  }`}
                >
                  {profile.healthScore >= 80
                    ? "Healthy"
                    : profile.healthScore >= 60
                    ? "Needs Review"
                    : "Critical"}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full grid grid-cols-2 gap-3">
              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <span className="font-label text-label-sm text-light-error block">
                  Critical Errors
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {profile.criticalIssues}
                </span>
              </div>
              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <span className="font-label text-label-sm text-warning block">Warnings</span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {profile.warningsCount}
                </span>
              </div>
              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <span className="font-label text-label-sm text-info block">Analyzed URLs</span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {profile.urlsCrawled.toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <span className="font-label text-label-sm text-success block">Authority</span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {profile.authorityScore}/100
                </span>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Data Tables Row: Top Keywords + Top Organic Pages */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Top-Performing Keywords */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
          <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Top-Performing Keywords
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("keyword-research")}
              className="font-label text-label-lg text-light-primary hover:underline cursor-pointer"
            >
              All {profile.organicKeywords.toLocaleString()}
            </button>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    Keyword
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    Intent
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Pos.
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Volume
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {profile.topKeywords.map((kw) => (
                  <tr
                    key={kw.keyword}
                    onClick={() => onInspectKeyword(kw.keyword)}
                    className="hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="px-4 py-3 font-semibold text-light-primary hover:underline">
                      {kw.keyword}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${intentBadgeClass(
                          kw.intent
                        )}`}
                      >
                        {kw.intent}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-light-on-surface">
                      {kw.position}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-light-on-surface-variant">
                      {kw.volume.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* Top Organic Pages */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
          <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Top Organic Pages
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("on-page-seo")}
              className="font-label text-label-lg text-light-primary hover:underline cursor-pointer"
            >
              Inspect Pages
            </button>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    URL Path
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Keywords
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Traffic
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {profile.topPages.map((pg) => (
                  <tr
                    key={pg.path}
                    className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                  >
                    <td className="px-4 py-3 font-mono text-mono-sm text-light-primary">
                      {pg.path}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-light-on-surface-variant">
                      {pg.keywords.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-light-on-surface">
                      {pg.traffic.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* Bottom Row: Competitor Comparison + Recent SEO Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
          <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Competitor Comparison
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("competitor-analysis")}
              className="font-label text-label-lg text-light-primary hover:underline cursor-pointer"
            >
              Open Gap Analysis
            </button>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    Domain
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Authority
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Org. Traffic
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Keyword Overlap
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {profile.competitors.map((comp) => (
                  <tr
                    key={comp.domain}
                    className={
                      comp.isYou
                        ? "bg-light-surface-container-low/50"
                        : "hover:bg-light-surface-container-low transition-colors duration-state-change"
                    }
                  >
                    <td
                      className={`px-4 py-3 font-mono text-mono-sm ${
                        comp.isYou ? "font-semibold text-light-primary" : "text-light-on-surface"
                      }`}
                    >
                      {comp.domain}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-light-on-surface">
                      {comp.authority}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-light-on-surface">
                      {comp.traffic}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-light-on-surface-variant">
                      {comp.overlap}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* Recent SEO Activity */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Recent SEO Activity
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {profile.source === "live" ? "Live Feed" : "Last 7 days"}
            </span>
          </header>
          <ul className="divide-y divide-light-outline-variant flex flex-col">
            {profile.activities.map((act, idx) => (
              <li key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                <span
                  className={`material-symbols-outlined text-[18px] mt-0.5 shrink-0 ${
                    act.tone === "success"
                      ? "text-success"
                      : act.tone === "primary"
                      ? "text-light-primary"
                      : act.tone === "info"
                      ? "text-info"
                      : "text-warning"
                  }`}
                  aria-hidden="true"
                >
                  {act.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-semibold text-light-on-surface">{act.title}</p>
                  <p className="text-body-sm text-light-on-surface-variant">{act.subtitle}</p>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
