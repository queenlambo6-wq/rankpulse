"use client";

import React, { useMemo, useState } from "react";
import type {
  KeywordCategory,
  KeywordIdea,
  KeywordIntent,
  NavSectionId,
  SerpOverviewData,
  TrackedKeyword,
} from "@/types/seo";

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

function kdBadgeClass(kd: number): string {
  if (kd <= 29) return "bg-success-container text-on-success-container";
  if (kd <= 59) return "bg-warning-container text-on-warning-container";
  return "bg-light-error-container text-light-on-error-container";
}

function featureIcon(feature: string): string {
  const lower = feature.toLowerCase();
  if (lower.includes("snippet")) return "auto_awesome";
  if (lower.includes("people") || lower.includes("ask")) return "help_outline";
  if (lower.includes("video")) return "play_circle";
  if (lower.includes("review")) return "star";
  return "link";
}

interface KeywordResearchViewProps {
  mode: "keyword-research" | "keyword-magic" | "keyword-difficulty";
  keywords: KeywordIdea[];
  loading: boolean;
  seedQuery: string;
  onSearchKeywords: (params: {
    seed: string;
    engine: string;
    country: string;
    language: string;
  }) => void;
  onInspectSerp: (keyword: string, country: string) => void;
  onTrackKeyword: (kw: KeywordIdea) => void;
  onExportCsv: (rows: KeywordIdea[]) => void;
}

export function KeywordResearchView({
  mode,
  keywords,
  loading,
  seedQuery,
  onSearchKeywords,
  onInspectSerp,
  onTrackKeyword,
  onExportCsv,
}: KeywordResearchViewProps) {
  const [seed, setSeed] = useState(seedQuery || "free seo audit");
  const [engine, setEngine] = useState("google");
  const [country, setCountry] = useState("US");
  const [language, setLanguage] = useState("en");
  const [activeTab, setActiveTab] = useState<"all" | KeywordCategory>(
    mode === "keyword-magic" ? "clusters" : "all"
  );
  const [volFilter, setVolFilter] = useState("all");
  const [kdFilter, setKdFilter] = useState(mode === "keyword-difficulty" ? "easy" : "all");
  const [intentFilter, setIntentFilter] = useState("all");

  const filtered = useMemo(() => {
    return keywords.filter((row) => {
      if (activeTab !== "all" && row.category !== activeTab) return false;
      if (volFilter === "10000" && row.volume < 10000) return false;
      if (volFilter === "1000" && (row.volume < 1000 || row.volume >= 10000)) return false;
      if (volFilter === "100" && (row.volume < 100 || row.volume >= 1000)) return false;
      if (kdFilter === "easy" && row.kd > 29) return false;
      if (kdFilter === "medium" && (row.kd < 30 || row.kd > 59)) return false;
      if (kdFilter === "hard" && row.kd < 60) return false;
      if (intentFilter !== "all" && row.intent !== intentFilter) return false;
      return true;
    });
  }, [keywords, activeTab, volFilter, kdFilter, intentFilter]);

  const avgKd = useMemo(() => {
    if (filtered.length === 0) return 0;
    return Math.round(filtered.reduce((acc, k) => acc + k.kd, 0) / filtered.length);
  }, [filtered]);

  const totalVolume = useMemo(
    () => filtered.reduce((acc, k) => acc + k.volume, 0),
    [filtered]
  );

  const isLive = keywords.some((k) => k.source === "live");

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {mode === "keyword-magic"
                ? "Keyword Magic Tool"
                : mode === "keyword-difficulty"
                ? "Keyword Difficulty Checker"
                : "Keyword Research"}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                isLive
                  ? "bg-success-container text-on-success-container"
                  : "bg-info-container text-on-info-container"
              }`}
            >
              {isLive ? "Live AI + Suggest" : "Sample Baseline"}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {mode === "keyword-magic"
              ? "Expand any seed phrase into semantic topic clusters using real Google Autocomplete + Gemini AI."
              : mode === "keyword-difficulty"
              ? "Benchmark ranking difficulty (KD%), CPC competition, and low-hanging Top-10 opportunities."
              : "Discover high-intent keywords, analyze search difficulty, and cluster opportunities in real time."}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onExportCsv(filtered)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span className="font-label text-label-lg">Export CSV</span>
          </button>
        </div>
      </section>

      {/* Summary Strip for Keyword Magic / Difficulty */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Combined Monthly Volume
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {totalVolume.toLocaleString()}
            </span>
          </div>
          <span className="material-symbols-outlined text-[22px] text-light-primary">
            trending_up
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Average Difficulty (KD%)
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {avgKd}%
            </span>
          </div>
          <span className="material-symbols-outlined text-[22px] text-warning">speed</span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Easy Quick-Win Keywords (&lt;30% KD)
            </span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              {filtered.filter((k) => k.kd < 30).length}
            </span>
          </div>
          <span className="material-symbols-outlined text-[22px] text-success">bolt</span>
        </div>
      </section>

      {/* Keyword Search Card */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchKeywords({ seed, engine, country, language });
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-5 flex flex-col gap-1.5">
            <label htmlFor="seed-keyword-input" className="font-label text-label-lg text-light-on-surface">
              Seed Keyword or Phrase
            </label>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined text-[20px] text-light-primary absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="seed-keyword-input"
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="Enter keyword, topic, or niche..."
                className="w-full pl-10 pr-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label htmlFor="engine-select" className="font-label text-label-lg text-light-on-surface">
              Search Engine
            </label>
            <select
              id="engine-select"
              value={engine}
              onChange={(e) => setEngine(e.target.value)}
              className="w-full py-2.5 px-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="google">Google</option>
              <option value="bing">Bing</option>
              <option value="youtube">YouTube</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex flex-col gap-1.5">
            <label htmlFor="country-select" className="font-label text-label-lg text-light-on-surface">
              Country
            </label>
            <select
              id="country-select"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full py-2.5 px-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="US">United States</option>
              <option value="UK">United Kingdom</option>
              <option value="CA">Canada</option>
              <option value="DE">Germany</option>
              <option value="IN">India</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex flex-col gap-1.5">
            <label htmlFor="lang-select" className="font-label text-label-lg text-light-on-surface">
              Language
            </label>
            <select
              id="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full py-2.5 px-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="en">EN</option>
              <option value="es">ES</option>
              <option value="de">DE</option>
              <option value="fr">FR</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {loading ? "hourglass_top" : "manage_search"}
              </span>
              <span className="font-label text-label-lg">
                {loading ? "Searching..." : "Search Keywords"}
              </span>
            </button>
          </div>
        </form>

        {/* Discovery Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {(
              [
                { id: "all", label: `All Ideas (${keywords.length})` },
                { id: "related", label: "Related" },
                { id: "questions", label: "Questions" },
                { id: "longtail", label: "Long-Tail" },
                { id: "clusters", label: "Clusters" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded font-label text-label-sm cursor-pointer transition-colors duration-state-change ${
                  activeTab === tab.id
                    ? "bg-light-secondary-container text-light-on-secondary-container"
                    : "text-light-on-surface-variant hover:bg-light-surface-container-low"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Showing {filtered.length} of {keywords.length} {isLive ? "live" : "sample"} keywords
          </span>
        </div>
      </section>

      {/* Advanced Filters Bar */}
      <section
        aria-label="Advanced keyword filters"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-volume" className="font-label text-label-sm text-light-on-surface-variant">
              Volume:
            </label>
            <select
              id="filter-volume"
              value={volFilter}
              onChange={(e) => setVolFilter(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="all">Any Volume</option>
              <option value="10000">10,000+ / mo</option>
              <option value="1000">1,000 – 9,999 / mo</option>
              <option value="100">100 – 999 / mo</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-kd" className="font-label text-label-sm text-light-on-surface-variant">
              Difficulty (KD%):
            </label>
            <select
              id="filter-kd"
              value={kdFilter}
              onChange={(e) => setKdFilter(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="all">All Difficulty</option>
              <option value="easy">Easy (0 – 29%)</option>
              <option value="medium">Medium (30 – 59%)</option>
              <option value="hard">Hard (60 – 100%)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-intent" className="font-label text-label-sm text-light-on-surface-variant">
              Intent:
            </label>
            <select
              id="filter-intent"
              value={intentFilter}
              onChange={(e) => setIntentFilter(e.target.value)}
              className="rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="all">All Intents</option>
              <option value="Informational">Informational</option>
              <option value="Commercial">Commercial</option>
              <option value="Transactional">Transactional</option>
              <option value="Navigational">Navigational</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setVolFilter("all");
            setKdFilter("all");
            setIntentFilter("all");
            setActiveTab("all");
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-light-primary hover:bg-light-surface-container-low font-label text-label-sm transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            filter_alt_off
          </span>
          <span>Reset Filters</span>
        </button>
      </section>

      {/* Keyword Results Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        {filtered.length > 0 ? (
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
                    Volume
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    KD %
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    CPC
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    Trend
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                    SERP Features
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {filtered.map((row) => {
                  const pts = row.trend
                    .map((val, idx) => `${2 + idx * 12},${Math.round(18 - (val / 100) * 15)}`)
                    .join(" ");
                  const rising = row.trend[row.trend.length - 1] >= row.trend[0];
                  return (
                    <tr
                      key={row.keyword}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onInspectSerp(row.keyword, country)}
                          className="font-semibold text-light-primary hover:underline text-left cursor-pointer"
                        >
                          {row.keyword}
                        </button>
                        <span className="block text-label-sm text-light-on-surface-variant">
                          Cluster: {row.cluster}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${intentBadgeClass(
                            row.intent
                          )}`}
                        >
                          {row.intent}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-light-on-surface">
                        {row.volume.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm ${kdBadgeClass(
                            row.kd
                          )}`}
                        >
                          {row.kd}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-light-on-surface-variant">
                        ${row.cpc.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5">
                        <svg viewBox="0 0 64 20" className="w-16 h-5" aria-label="Search trend">
                          <polyline
                            fill="none"
                            stroke={rising ? "#15803D" : "#3525CD"}
                            strokeWidth="2"
                            points={pts}
                          />
                        </svg>
                      </td>
                      <td className="px-4 py-3.5 text-light-on-surface-variant">
                        <div className="flex items-center gap-1.5">
                          {row.serpFeatures.map((feat) => (
                            <span
                              key={feat}
                              className="material-symbols-outlined text-[16px]"
                              title={feat}
                            >
                              {featureIcon(feat)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onTrackKeyword(row)}
                            title="Add to Rank Tracker"
                            className="inline-flex items-center px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary text-light-on-surface-variant hover:text-light-primary font-label text-label-sm cursor-pointer"
                          >
                            + Track
                          </button>
                          <button
                            type="button"
                            onClick={() => onInspectSerp(row.keyword, country)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary text-light-on-surface font-label text-label-sm cursor-pointer"
                          >
                            Inspect SERP
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <span
              className="material-symbols-outlined text-[32px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              search_off
            </span>
            <p className="font-title text-title-md text-light-on-surface">
              No keywords match these filters
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Try widening your volume or difficulty range.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

interface SerpAnalysisViewProps {
  serp: SerpOverviewData;
  loading: boolean;
  onAnalyzeKeyword: (keyword: string, country: string) => void;
  onBackToKeywords: () => void;
  onAddToTracker: (keyword: string, volume: number, kd: number) => void;
  onOpenWritingAssistant: (keyword: string) => void;
  onExportSerpCsv: (serp: SerpOverviewData) => void;
  onCopyKeyword: (keyword: string) => void;
}

export function SerpAnalysisView({
  serp,
  loading,
  onAnalyzeKeyword,
  onBackToKeywords,
  onAddToTracker,
  onOpenWritingAssistant,
  onExportSerpCsv,
  onCopyKeyword,
}: SerpAnalysisViewProps) {
  const [query, setQuery] = useState(serp.keyword);
  const [country, setCountry] = useState(serp.country || "US");

  const maxBar = Math.max(...serp.monthlyTrend, 100);

  return (
    <div className="flex flex-col gap-6">
      {/* Contextual Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToKeywords}
          className="inline-flex items-center gap-1.5 text-body-sm font-label text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Keyword Research</span>
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) onAnalyzeKeyword(query.trim(), country);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Inspect any keyword SERP..."
            className="w-60 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="px-2.5 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface"
          >
            <option value="US">US</option>
            <option value="UK">UK</option>
            <option value="CA">CA</option>
            <option value="DE">DE</option>
            <option value="IN">IN</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[16px]">
              {loading ? "hourglass_top" : "troubleshoot"}
            </span>
            <span>{loading ? "Analyzing..." : "Analyze Live SERP"}</span>
          </button>
        </form>
      </div>

      {/* Entity Title & Key Actions */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">{serp.keyword}</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${intentBadgeClass(
                serp.intent
              )}`}
            >
              {serp.intent} Intent
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
              {serp.country} • {serp.device}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                serp.source === "live"
                  ? "bg-success-container text-on-success-container"
                  : "bg-info-container text-on-info-container"
              }`}
            >
              {serp.dataAccuracyTier || (serp.source === "live" ? "Live Crawled SERP" : "Sample Baseline")}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Detailed SERP intelligence, ranking difficulty, and top-10 competitor breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onCopyKeyword(serp.keyword)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              content_copy
            </span>
            <span>Copy Keyword</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenWritingAssistant(serp.keyword)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              edit_note
            </span>
            <span>Open in Writing Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onExportSerpCsv(serp)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              download
            </span>
            <span>Export SERP CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onAddToTracker(serp.keyword, serp.usVolume, serp.kd)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_chart
            </span>
            <span>Add to Rank Tracker</span>
          </button>
        </div>
      </section>

      {/* AI Strategic Takeaway Callout */}
      {serp.aiSummary ? (
        <section className="bg-light-secondary-container/45 border border-light-outline-variant rounded-md p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] text-light-primary mt-0.5">
            auto_awesome
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-surface">
              AI SERP Ranking Strategy
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">{serp.aiSummary}</p>
          </div>
        </section>
      ) : null}

      {/* 4 Core Keyword Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            {serp.country} Search Volume
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {serp.usVolume.toLocaleString()}{" "}
            <span className="text-body-sm font-body text-light-on-surface-variant">/ mo</span>
          </p>
          <span className="text-body-sm text-light-on-surface-variant tabular-nums">
            {serp.globalVolume.toLocaleString()} global volume
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Keyword Difficulty
          </span>
          <div className="flex items-baseline gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {serp.kd}%
            </p>
            <span
              className={`px-2 py-0.5 rounded-full font-label text-label-sm ${kdBadgeClass(
                serp.kd
              )}`}
            >
              {serp.kdLabel}
            </span>
          </div>
          <span className="text-body-sm text-light-on-surface-variant">
            ~{serp.referringDomainsNeeded} referring domains needed
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            CPC &amp; Ad Competition
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            ${serp.cpc.toFixed(2)}
          </p>
          <span className="text-body-sm text-light-on-surface-variant">
            Competition: {serp.competition.toFixed(2)} (
            {serp.competition >= 0.65 ? "High" : serp.competition >= 0.35 ? "Moderate" : "Low"})
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            SERP Features
          </span>
          <div className="flex flex-wrap gap-1.5">
            {serp.serpFeatures.map((feat) => (
              <span
                key={feat}
                className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm"
              >
                {feat}
              </span>
            ))}
          </div>
          <span className="text-body-sm text-light-on-surface-variant">
            High organic CTR potential
          </span>
        </article>
      </section>

      {/* 12-Month Trend + Global Volume Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <header>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              12-Month Search Volume Trend
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Monthly search interest trajectory (Jan – Dec 2026)
            </p>
          </header>
          <svg
            viewBox="0 0 680 160"
            className="w-full h-40"
            role="img"
            aria-label="12-month search volume bar chart"
          >
            <g fill="#4F46E5" opacity="0.9">
              {serp.monthlyTrend.map((val, idx) => {
                const h = Math.max(16, Math.round((val / maxBar) * 120));
                const x = 20 + idx * 54;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={140 - h}
                    width="32"
                    height={h}
                    rx="4"
                    fill={idx === 11 ? "#3525CD" : "#4F46E5"}
                  />
                );
              })}
            </g>
            <g
              fill="#464555"
              fontSize="11"
              fontFamily="Instrument Sans, sans-serif"
              textAnchor="middle"
            >
              {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(
                (m, idx) => (
                  <text key={m} x={36 + idx * 54} y="156">
                    {m}
                  </text>
                )
              )}
            </g>
          </svg>
        </article>

        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
          <header>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Global Volume</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Top countries by search demand
            </p>
          </header>
          <div className="flex flex-col gap-3">
            {serp.countryBreakdown.map((c) => (
              <div key={c.country} className="flex items-center justify-between text-body-sm">
                <span className="font-semibold text-light-on-surface">{c.country}</span>
                <span className="tabular-nums text-light-on-surface-variant">
                  {Number(c.volume).toLocaleString()} ({c.share}%)
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Top 10 SERP Analysis Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              SERP Analysis (Top Ranking Pages)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Competitive landscape snapshot for &ldquo;{serp.keyword}&rdquo;
            </p>
          </div>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                  Pos.
                </th>
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm">
                  URL &amp; Page Title
                </th>
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                  Authority
                </th>
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                  Ref. Domains
                </th>
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                  Est. Traffic
                </th>
                <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-sm text-right">
                  Words
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {serp.topPages.map((row) => (
                <tr
                  key={`${row.position}-${row.url}`}
                  className={
                    row.isProjectDomain
                      ? "bg-light-secondary-container/30 hover:bg-light-surface-container-low"
                      : "hover:bg-light-surface-container-low"
                  }
                >
                  <td
                    className={`px-4 py-3.5 tabular-nums font-semibold ${
                      row.isProjectDomain ? "text-light-primary" : "text-light-on-surface"
                    }`}
                  >
                    {row.position}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-semibold text-light-on-surface block">
                      {row.title} {row.isProjectDomain ? "(You)" : ""}
                    </span>
                    <a
                      href={row.url.startsWith("http") ? row.url : `https://${row.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-mono-sm text-light-primary hover:underline"
                    >
                      {row.url.replace(/^https?:\/\//, "")}
                    </a>
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                    {row.authority}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {row.referringDomains.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                    {row.estimatedTraffic.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-light-on-surface-variant">
                    {row.wordCount.toLocaleString()}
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

interface RankTrackerViewProps {
  activeProject: string;
  tracked: TrackedKeyword[];
  onAddTracked: (keyword: string) => void;
  onRemoveTracked: (id: string) => void;
  onInspectSerp: (keyword: string) => void;
  onNavigate?: (section: NavSectionId) => void;
}

export function RankTrackerView({
  activeProject,
  tracked,
  onAddTracked,
  onRemoveTracked,
  onInspectSerp,
}: RankTrackerViewProps) {
  const [newKw, setNewKw] = useState("");

  const top3Count = tracked.filter((t) => t.position <= 3).length;
  const improvedCount = tracked.filter((t) => t.previousPosition > t.position).length;
  const avgPos =
    tracked.length > 0
      ? (tracked.reduce((acc, t) => acc + t.position, 0) / tracked.length).toFixed(1)
      : "—";

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Rank Tracker</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Monitor daily SERP position movements for{" "}
            <span className="font-mono text-mono-sm text-light-primary">{activeProject}</span>.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newKw.trim()) {
              onAddTracked(newKw.trim());
              setNewKw("");
            }
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={newKw}
            onChange={(e) => setNewKw(e.target.value)}
            placeholder="Add keyword to track..."
            className="w-60 px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add Keyword</span>
          </button>
        </form>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Tracked Keywords
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {tracked.length}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Average Position
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            #{avgPos}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Top 3 / Improved
          </span>
          <p className="font-headline text-headline-lg text-success tabular-nums mt-1">
            {top3Count} Top 3 • +{improvedCount} Up
          </p>
        </div>
      </section>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                  Keyword
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Position
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Change
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Volume
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  KD %
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                  Ranking URL
                </th>
                <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant text-body-sm">
              {tracked.map((item) => {
                const delta = item.previousPosition - item.position;
                return (
                  <tr key={item.id} className="hover:bg-light-surface-container-low">
                    <td className="px-4 py-3.5 font-semibold text-light-primary">
                      <button
                        type="button"
                        onClick={() => onInspectSerp(item.keyword)}
                        className="hover:underline cursor-pointer text-left"
                      >
                        {item.keyword}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-semibold">
                      #{item.position}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                          delta > 0
                            ? "bg-success-container text-on-success-container"
                            : delta < 0
                            ? "bg-light-error-container text-light-on-error-container"
                            : "bg-light-surface-container text-light-on-surface-variant"
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta === 0 ? "0" : String(delta)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {item.volume.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{item.kd}%</td>
                    <td className="px-4 py-3.5 font-mono text-mono-sm text-light-primary">
                      {item.url}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveTracked(item.id)}
                        className="text-light-on-surface-variant hover:text-light-error font-label text-label-sm cursor-pointer"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
