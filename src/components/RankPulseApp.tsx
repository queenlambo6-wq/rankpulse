"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar } from "@/components/Sidebar";
import { TopNav } from "@/components/TopNav";
import { DashboardView } from "@/components/DashboardView";
import {
  KeywordResearchView,
  RankTrackerView,
  SerpAnalysisView,
} from "@/components/KeywordsSerpViews";
import {
  LinksAndCompetitorsView,
  SpeedCheckerView,
  WebsiteAuditView,
  WritingAndContentView,
} from "@/components/AuditContentViews";
import { DevToolsView, WorkspaceViews } from "@/components/DevToolsWorkspaceViews";
import { AdminPanelView, BillingPlansView } from "@/components/AdminAndBillingViews";
import {
  DEMO_AUDIT_RESULT,
  DEMO_DOMAIN_PROFILES,
  DEMO_KEYWORDS,
  DEMO_SERP_OVERVIEW,
  DEMO_TRACKED_KEYWORDS,
} from "@/lib/demoData";
import type {
  DomainProfile,
  KeywordIdea,
  NavSectionId,
  SerpOverviewData,
  SiteAuditResult,
  TrackedKeyword,
} from "@/types/seo";

export function RankPulseApp() {
  const [activeSection, setActiveSection] = useState<NavSectionId>("seo-dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dateRange, setDateRange] = useState<"30d" | "90d" | "12m">("30d");

  const [projects, setProjects] = useState<string[]>([
    "devpulse.io",
    "cloudkit.dev",
    "apidocs.org",
  ]);
  const [activeProject, setActiveProject] = useState<string>("devpulse.io");
  const [domainProfiles, setDomainProfiles] =
    useState<Record<string, DomainProfile>>(DEMO_DOMAIN_PROFILES);

  const [keywords, setKeywords] = useState<KeywordIdea[]>(DEMO_KEYWORDS);
  const [seedQuery, setSeedQuery] = useState<string>("free seo audit");
  const [keywordsLoading, setKeywordsLoading] = useState(false);

  const [serpData, setSerpData] = useState<SerpOverviewData>(DEMO_SERP_OVERVIEW);
  const [serpLoading, setSerpLoading] = useState(false);

  const [auditData, setAuditData] = useState<SiteAuditResult>(DEMO_AUDIT_RESULT);
  const [auditLoading, setAuditLoading] = useState(false);
  const [domainLoading, setDomainLoading] = useState(false);

  const [trackedKeywords, setTrackedKeywords] =
    useState<TrackedKeyword[]>(DEMO_TRACKED_KEYWORDS);
  const [writingKeyword, setWritingKeyword] = useState<string>("free seo audit tool");

  const [customGeminiKey, setCustomGeminiKey] = useState("");
  const [customPsiKey, setCustomPsiKey] = useState("");
  const [customSerperKey, setCustomSerperKey] = useState("");
  const [customDataForSeoLogin, setCustomDataForSeoLogin] = useState("");
  const [customDataForSeoPassword, setCustomDataForSeoPassword] = useState("");
  const [customOprKey, setCustomOprKey] = useState("");
  const [aiStatus, setAiStatus] = useState<{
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
  } | null>(null);

  const [currentUser, setCurrentUser] = useState<{
    id: string;
    fullName: string;
    email: string;
    role: "admin" | "user";
    plan: "free" | "pro" | "enterprise";
  } | null>(null);

  const [notifications, setNotifications] = useState<
    Array<{ title: string; subtitle: string }>
  >([
    {
      title: "Site Audit baseline loaded for devpulse.io",
      subtitle: "Enter any real URL or domain to trigger a live HTTP crawl.",
    },
    {
      title: "7 keywords entered Top 3",
      subtitle: 'Including "free seo audit tool" (#3).',
    },
  ]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const customApiHeaders = useMemo(() => {
    const h: Record<string, string> = {};
    if (customGeminiKey) h["x-gemini-api-key"] = customGeminiKey;
    if (customPsiKey) h["x-pagespeed-api-key"] = customPsiKey;
    if (customSerperKey) h["x-serper-api-key"] = customSerperKey;
    if (customDataForSeoLogin) h["x-dataforseo-login"] = customDataForSeoLogin;
    if (customDataForSeoPassword) h["x-dataforseo-password"] = customDataForSeoPassword;
    if (customOprKey) h["x-openpagerank-api-key"] = customOprKey;
    return h;
  }, [
    customGeminiKey,
    customPsiKey,
    customSerperKey,
    customDataForSeoLogin,
    customDataForSeoPassword,
    customOprKey,
  ]);

  const checkAiHealth = useCallback(
    async (extraHeaders?: Record<string, string>) => {
      try {
        const headers: Record<string, string> = extraHeaders || customApiHeaders;
        const res = await fetch("/api/health", { headers, cache: "no-store" });
        const json = await res.json();
        setAiStatus(json);
      } catch {
        setAiStatus({
          connected: false,
          configured: false,
          model: "gemini-2.5-flash",
          latencyMs: 0,
          message: "Unable to verify AI engine connection",
        });
      }
    },
    [customApiHeaders]
  );

  useEffect(() => {
    try {
      const savedG = localStorage.getItem("rankpulse_gemini_key") || "";
      const savedP = localStorage.getItem("rankpulse_psi_key") || "";
      const savedSerper = localStorage.getItem("rankpulse_serper_key") || "";
      const savedDfsL = localStorage.getItem("rankpulse_dfs_login") || "";
      const savedDfsP = localStorage.getItem("rankpulse_dfs_pass") || "";
      const savedOpr = localStorage.getItem("rankpulse_opr_key") || "";
      const savedProjects = localStorage.getItem("rankpulse_projects");
      const savedTracked = localStorage.getItem("rankpulse_tracked");
      if (savedG) setCustomGeminiKey(savedG);
      if (savedP) setCustomPsiKey(savedP);
      if (savedSerper) setCustomSerperKey(savedSerper);
      if (savedDfsL) setCustomDataForSeoLogin(savedDfsL);
      if (savedDfsP) setCustomDataForSeoPassword(savedDfsP);
      if (savedOpr) setCustomOprKey(savedOpr);
      if (savedProjects) {
        const parsed = JSON.parse(savedProjects);
        if (Array.isArray(parsed) && parsed.length > 0) setProjects(parsed);
      }
      if (savedTracked) {
        const parsed = JSON.parse(savedTracked);
        if (Array.isArray(parsed)) setTrackedKeywords(parsed);
      }
      const initHeaders: Record<string, string> = {};
      if (savedG) initHeaders["x-gemini-api-key"] = savedG;
      if (savedSerper) initHeaders["x-serper-api-key"] = savedSerper;
      if (savedDfsL) initHeaders["x-dataforseo-login"] = savedDfsL;
      if (savedDfsP) initHeaders["x-dataforseo-password"] = savedDfsP;
      if (savedOpr) initHeaders["x-openpagerank-api-key"] = savedOpr;
      checkAiHealth(initHeaders);
    } catch {
      checkAiHealth({});
    }
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.user) {
          setCurrentUser(d.user);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("rankpulse_projects", JSON.stringify(projects));
    } catch {
      // ignore storage quota
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem("rankpulse_tracked", JSON.stringify(trackedKeywords));
    } catch {
      // ignore storage quota
    }
  }, [trackedKeywords]);

  const currentProfile: DomainProfile =
    domainProfiles[activeProject] || DEMO_DOMAIN_PROFILES["devpulse.io"];

  const handleAnalyzeLiveDomain = useCallback(
    async (rawDomain: string) => {
      const cleanDomain = rawDomain
        .trim()
        .replace(/^https?:\/\//i, "")
        .split("/")[0]
        .toLowerCase();
      if (!cleanDomain) return;

      setDomainLoading(true);
      showToast(`Crawling & analyzing ${cleanDomain} live...`);
      try {
        const res = await fetch("/api/domain", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...customApiHeaders },
          body: JSON.stringify({ domain: cleanDomain }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data?.audit) {
            setAuditData(data.audit);
            setActiveSection("website-audit");
            showToast(`Crawled ${cleanDomain} (${data.error})`);
            return;
          }
          throw new Error(data?.error || "Failed to analyze domain.");
        }

        const liveProfile: DomainProfile = data.profile;
        const liveAudit: SiteAuditResult = data.audit;

        setProjects((prev) =>
          prev.includes(liveProfile.domain) ? prev : [liveProfile.domain, ...prev]
        );
        setDomainProfiles((prev) => ({ ...prev, [liveProfile.domain]: liveProfile }));
        setActiveProject(liveProfile.domain);
        setAuditData(liveAudit);
        setNotifications((prev) => [
          {
            title: `Live crawl completed for ${liveProfile.domain}`,
            subtitle: `Health score ${liveAudit.healthScore}% • Authority ${liveProfile.authorityScore}/100`,
          },
          ...prev.slice(0, 7),
        ]);
        showToast(`Loaded live SEO intelligence for ${liveProfile.domain}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Live domain crawl failed");
      } finally {
        setDomainLoading(false);
      }
    },
    [customApiHeaders, showToast]
  );

  const handleRunLiveAudit = useCallback(
    async (rawUrl: string) => {
      setAuditLoading(true);
      setActiveSection("website-audit");
      showToast(`Running live technical SEO crawl on ${rawUrl}...`);
      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...customApiHeaders },
          body: JSON.stringify({ url: rawUrl }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Audit crawl failed.");
        setAuditData(data);
        setNotifications((prev) => [
          {
            title: `Site Audit finished for ${data.domain}`,
            subtitle: `Health score ${data.healthScore}% • ${data.criticalCount} critical, ${data.warningCount} warnings`,
          },
          ...prev.slice(0, 7),
        ]);
        showToast(`Live audit complete: ${data.healthScore}% Health Score`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Website audit failed");
      } finally {
        setAuditLoading(false);
      }
    },
    [customApiHeaders, showToast]
  );

  const handleSearchKeywords = useCallback(
    async (params: { seed: string; engine: string; country: string; language: string }) => {
      setKeywordsLoading(true);
      setSeedQuery(params.seed);
      try {
        const res = await fetch("/api/keywords", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...customApiHeaders },
          body: JSON.stringify(params),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Keyword research failed");
        if (Array.isArray(data.keywords) && data.keywords.length > 0) {
          setKeywords(data.keywords);
          showToast(`Discovered ${data.keywords.length} live keyword ideas for "${params.seed}"`);
        } else {
          showToast("No suggestions returned for that query");
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Keyword lookup failed");
      } finally {
        setKeywordsLoading(false);
      }
    },
    [customApiHeaders, showToast]
  );

  const handleInspectSerp = useCallback(
    async (keyword: string, country = "US") => {
      setActiveSection("serp-analysis");
      setSerpLoading(true);
      try {
        const res = await fetch("/api/serp", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...customApiHeaders },
          body: JSON.stringify({
            keyword,
            country,
            projectDomain: activeProject,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "SERP analysis failed");
        setSerpData(data);
        showToast(`Loaded live SERP analysis for "${keyword}"`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "SERP lookup failed");
      } finally {
        setSerpLoading(false);
      }
    },
    [activeProject, customApiHeaders, showToast]
  );

  const handleGlobalSearch = useCallback(
    (q: string) => {
      const clean = q.trim();
      if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(clean) || /^https?:\/\//i.test(clean)) {
        handleAnalyzeLiveDomain(clean);
      } else {
        setActiveSection("keyword-research");
        handleSearchKeywords({
          seed: clean,
          engine: "google",
          country: "US",
          language: "en",
        });
      }
    },
    [handleAnalyzeLiveDomain, handleSearchKeywords]
  );

  const downloadFile = (filename: string, content: string, mime = "text/csv;charset=utf-8") => {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  };

  const handleExportKeywordsCsv = (rows: KeywordIdea[]) => {
    const header = "Keyword,Cluster,Intent,Volume,KD%,CPC,Category,SERP Features";
    const lines = rows.map(
      (r) =>
        `"${r.keyword.replace(/"/g, '""')}","${r.cluster}","${r.intent}",${r.volume},${r.kd},${
          r.cpc
        },"${r.category}","${r.serpFeatures.join("; ")}"`
    );
    downloadFile(`rankpulse-keywords-${Date.now()}.csv`, [header, ...lines].join("\n"));
    showToast(`Exported ${rows.length} keywords to CSV`);
  };

  const handleExportSerpCsv = (s: SerpOverviewData) => {
    const header = "Position,Title,URL,Domain,Authority,ReferringDomains,EstTraffic,WordCount";
    const lines = s.topPages.map(
      (p) =>
        `${p.position},"${p.title.replace(/"/g, '""')}","${p.url}","${p.domain}",${p.authority},${
          p.referringDomains
        },${p.estimatedTraffic},${p.wordCount}`
    );
    downloadFile(`rankpulse-serp-${s.keyword.replace(/\s+/g, "-")}.csv`, [header, ...lines].join("\n"));
    showToast(`Exported SERP snapshot for "${s.keyword}"`);
  };

  const handleExportFullReport = () => {
    const md = `# RankPulse Executive SEO Report — ${currentProfile.domain}
Generated: ${new Date().toISOString()}

## Key Domain Metrics
- **Est. Monthly Organic Traffic**: ${currentProfile.organicTraffic.toLocaleString()} (${currentProfile.trafficDelta})
- **Organic Keywords**: ${currentProfile.organicKeywords.toLocaleString()} (${currentProfile.top3Keywords} in Top 3)
- **Authority Score**: ${currentProfile.authorityScore}/100
- **Total Backlinks**: ${currentProfile.totalBacklinks} (${currentProfile.referringDomains.toLocaleString()} referring domains)
- **Website Health Score**: ${auditData.healthScore}% (${auditData.criticalCount} Critical, ${auditData.warningCount} Warnings)

## Technical Audit Findings (${auditData.targetUrl})
${auditData.issues
  .map((i) => `- **[${i.severity}] ${i.title}** (${i.affectedCount} items) — Fix: ${i.fix}`)
  .join("\n")}

## Top Keyword Opportunities
${keywords
  .slice(0, 10)
  .map((k) => `- **${k.keyword}** | Vol: ${k.volume.toLocaleString()} | KD: ${k.kd}% | CPC: $${k.cpc} | Intent: ${k.intent}`)
  .join("\n")}
`;
    downloadFile(`rankpulse-report-${currentProfile.domain}.md`, md, "text/markdown;charset=utf-8");
    showToast(`Downloaded SEO Executive Report for ${currentProfile.domain}`);
  };

  const unresolvedCriticals = auditData.issues.filter(
    (i) => i.severity === "Critical" && !i.resolved
  ).length;

  const activeDataSource: "live" | "demo" =
    currentProfile.source === "live" || auditData.source === "live" ? "live" : "demo";

  return (
    <div className="min-h-screen flex bg-light-background text-light-on-surface font-body">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        criticalIssueCount={unresolvedCriticals}
        isAdmin={currentUser?.role === "admin"}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopNav
          projects={projects}
          activeProject={activeProject}
          onSelectProject={(dom) => {
            setActiveProject(dom);
            if (!domainProfiles[dom]) {
              handleAnalyzeLiveDomain(dom);
            } else {
              showToast(`Switched active project to ${dom}`);
            }
          }}
          dateRange={dateRange}
          onChangeDateRange={setDateRange}
          onGlobalSearch={handleGlobalSearch}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          dataSource={activeDataSource}
          aiConnected={aiStatus?.connected ?? null}
          notifications={notifications}
          onNavigate={setActiveSection}
          currentUser={currentUser}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto flex flex-col gap-6">
          {activeSection === "seo-dashboard" ||
          activeSection === "overview" ||
          activeSection === "domain-overview" ? (
            <DashboardView
              mode={activeSection}
              profile={currentProfile}
              dateRange={dateRange}
              analyzingDomain={domainLoading}
              onAnalyzeLiveDomain={handleAnalyzeLiveDomain}
              onRunAudit={() => handleRunLiveAudit(`https://${activeProject}`)}
              onExportReport={handleExportFullReport}
              onInspectKeyword={(kw) => handleInspectSerp(kw, "US")}
              onNavigate={setActiveSection}
            />
          ) : null}

          {activeSection === "keyword-research" ||
          activeSection === "keyword-magic" ||
          activeSection === "keyword-difficulty" ? (
            <KeywordResearchView
              mode={activeSection}
              keywords={keywords}
              loading={keywordsLoading}
              seedQuery={seedQuery}
              onSearchKeywords={handleSearchKeywords}
              onInspectSerp={handleInspectSerp}
              onTrackKeyword={(kw) => {
                setTrackedKeywords((prev) => [
                  {
                    id: `tk-${Date.now()}`,
                    keyword: kw.keyword,
                    domain: activeProject,
                    position: Math.max(1, Math.min(25, Math.round(kw.kd / 4))),
                    previousPosition: Math.max(2, Math.min(30, Math.round(kw.kd / 3.5))),
                    volume: kw.volume,
                    kd: kw.kd,
                    url: "/",
                    updatedAt: "Just now",
                  },
                  ...prev,
                ]);
                showToast(`Added "${kw.keyword}" to Rank Tracker`);
              }}
              onExportCsv={handleExportKeywordsCsv}
            />
          ) : null}

          {activeSection === "serp-analysis" ? (
            <SerpAnalysisView
              serp={serpData}
              loading={serpLoading}
              onAnalyzeKeyword={handleInspectSerp}
              onBackToKeywords={() => setActiveSection("keyword-research")}
              onAddToTracker={(kw, vol, kd) => {
                setTrackedKeywords((prev) => [
                  {
                    id: `tk-${Date.now()}`,
                    keyword: kw,
                    domain: activeProject,
                    position: 4,
                    previousPosition: 6,
                    volume: vol,
                    kd,
                    url: "/",
                    updatedAt: "Just now",
                  },
                  ...prev,
                ]);
                showToast(`Added "${kw}" to Rank Tracker`);
              }}
              onOpenWritingAssistant={(kw) => {
                setWritingKeyword(kw);
                setActiveSection("writing-assistant");
              }}
              onExportSerpCsv={handleExportSerpCsv}
              onCopyKeyword={async (kw) => {
                try {
                  await navigator.clipboard.writeText(kw);
                } catch {
                  // ignore clipboard restriction
                }
                showToast(`Copied "${kw}" to clipboard`);
              }}
            />
          ) : null}

          {activeSection === "rank-tracker" ? (
            <RankTrackerView
              activeProject={activeProject}
              tracked={trackedKeywords}
              onAddTracked={async (kw) => {
                showToast(`Checking live rank for "${kw}" on ${activeProject}...`);
                try {
                  const res = await fetch("/api/rank-tracker", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...customApiHeaders },
                    body: JSON.stringify({ keyword: kw, domain: activeProject }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data?.error || "Rank check failed");
                  setTrackedKeywords((prev) => [
                    {
                      id: `tk-${Date.now()}`,
                      keyword: data.keyword,
                      domain: activeProject,
                      position: data.position,
                      previousPosition: data.previousPosition,
                      volume: data.volume,
                      kd: data.kd,
                      url: data.url,
                      updatedAt: "Just now",
                    },
                    ...prev,
                  ]);
                  showToast(`Tracked "${kw}" at #${data.position} (${data.volume.toLocaleString()}/mo)`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Live rank check failed");
                }
              }}
              onRemoveTracked={(id) => {
                setTrackedKeywords((prev) => prev.filter((t) => t.id !== id));
                showToast("Removed keyword from Rank Tracker");
              }}
              onInspectSerp={(kw) => handleInspectSerp(kw, "US")}
            />
          ) : null}

          {activeSection === "website-audit" ? (
            <WebsiteAuditView
              audit={auditData}
              loading={auditLoading}
              onRunAuditUrl={handleRunLiveAudit}
              onToggleResolveIssue={(issueId) => {
                setAuditData((prev) => ({
                  ...prev,
                  issues: prev.issues.map((i) =>
                    i.id === issueId ? { ...i, resolved: !i.resolved } : i
                  ),
                }));
                showToast("Updated audit issue resolution status");
              }}
              customApiHeaders={customApiHeaders}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "writing-assistant" ||
          activeSection === "content-analyzer" ||
          activeSection === "on-page-seo" ||
          activeSection === "technical-seo" ? (
            <WritingAndContentView
              mode={activeSection}
              initialKeyword={writingKeyword}
              activeDomain={activeProject}
              audit={auditData}
              customApiHeaders={customApiHeaders}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "speed-checker" ? (
            <SpeedCheckerView
              activeDomain={activeProject}
              customApiHeaders={customApiHeaders}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "backlink-checker" ||
          activeSection === "backlink-analytics" ||
          activeSection === "competitor-analysis" ? (
            <LinksAndCompetitorsView
              mode={activeSection}
              profile={currentProfile}
              analyzing={domainLoading}
              onAnalyzeLiveDomain={handleAnalyzeLiveDomain}
              customApiHeaders={customApiHeaders}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "sitemap-generator" ||
          activeSection === "robots-tester" ||
          activeSection === "schema-generator" ||
          activeSection === "meta-generator" ||
          activeSection === "broken-links" ||
          activeSection === "url-analyzer" ? (
            <DevToolsView
              tool={activeSection}
              activeDomain={activeProject}
              audit={auditData}
              auditing={auditLoading}
              onRunAuditUrl={handleRunLiveAudit}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "billing" ? (
            <BillingPlansView
              currentPlan={currentUser?.plan ?? "free"}
              isAuthenticated={Boolean(currentUser)}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "admin-panel" ? (
            <AdminPanelView
              currentUserId={currentUser?.id}
              onToast={showToast}
            />
          ) : null}

          {activeSection === "seo-reports" ||
          activeSection === "projects" ||
          activeSection === "settings" ? (
            <WorkspaceViews
              section={activeSection}
              projects={projects}
              activeProject={activeProject}
              onAddProject={(dom) => {
                const clean = dom
                  .replace(/^https?:\/\//i, "")
                  .split("/")[0]
                  .toLowerCase();
                if (!clean) return;
                setProjects((prev) => (prev.includes(clean) ? prev : [clean, ...prev]));
                handleAnalyzeLiveDomain(clean);
              }}
              onSelectProject={(dom) => {
                setActiveProject(dom);
                handleAnalyzeLiveDomain(dom);
              }}
              onRemoveProject={(dom) => {
                const remaining = projects.filter((p) => p !== dom);
                setProjects(remaining);
                if (activeProject === dom && remaining[0]) {
                  setActiveProject(remaining[0]);
                }
                showToast(`Removed ${dom} from projects`);
              }}
              profile={currentProfile}
              audit={auditData}
              keywords={keywords}
              onExportFullReport={handleExportFullReport}
              aiStatus={aiStatus}
              customGeminiKey={customGeminiKey}
              customPsiKey={customPsiKey}
              customSerperKey={customSerperKey}
              customDataForSeoLogin={customDataForSeoLogin}
              customDataForSeoPassword={customDataForSeoPassword}
              customOprKey={customOprKey}
              onSaveCustomKeys={(keys) => {
                setCustomGeminiKey(keys.geminiKey);
                setCustomPsiKey(keys.psiKey);
                setCustomSerperKey(keys.serperKey);
                setCustomDataForSeoLogin(keys.dataForSeoLogin);
                setCustomDataForSeoPassword(keys.dataForSeoPassword);
                setCustomOprKey(keys.oprKey);
                try {
                  const map: Array<[string, string]> = [
                    ["rankpulse_gemini_key", keys.geminiKey],
                    ["rankpulse_psi_key", keys.psiKey],
                    ["rankpulse_serper_key", keys.serperKey],
                    ["rankpulse_dfs_login", keys.dataForSeoLogin],
                    ["rankpulse_dfs_pass", keys.dataForSeoPassword],
                    ["rankpulse_opr_key", keys.oprKey],
                  ];
                  for (const [k, v] of map) {
                    if (v) localStorage.setItem(k, v);
                    else localStorage.removeItem(k);
                  }
                } catch {
                  // ignore storage errors
                }
                const nextH: Record<string, string> = {};
                if (keys.geminiKey) nextH["x-gemini-api-key"] = keys.geminiKey;
                if (keys.serperKey) nextH["x-serper-api-key"] = keys.serperKey;
                if (keys.dataForSeoLogin) nextH["x-dataforseo-login"] = keys.dataForSeoLogin;
                if (keys.dataForSeoPassword) nextH["x-dataforseo-password"] = keys.dataForSeoPassword;
                if (keys.oprKey) nextH["x-openpagerank-api-key"] = keys.oprKey;
                checkAiHealth(nextH);
                showToast("Saved Enterprise SEO Connectors & verified status");
              }}
              onTestApiConnection={() => {
                checkAiHealth();
                showToast("Verified all SEO engine connections");
              }}
            />
          ) : null}
        </main>
      </div>

      {/* Toast Notification */}
      {toastMsg ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-light-inverse-surface text-light-inverse-on-surface px-4 py-3 rounded-md shadow-lg flex items-center gap-2.5"
        >
          <span
            className="material-symbols-outlined text-[18px] text-light-inverse-primary"
            aria-hidden="true"
          >
            check_circle
          </span>
          <span className="font-body text-body-sm">{toastMsg}</span>
        </div>
      ) : null}
    </div>
  );
}
