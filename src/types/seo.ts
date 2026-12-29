export type NavSectionId =
  | "overview"
  | "seo-dashboard"
  | "domain-overview"
  | "keyword-research"
  | "keyword-magic"
  | "keyword-difficulty"
  | "rank-tracker"
  | "serp-analysis"
  | "backlink-checker"
  | "backlink-analytics"
  | "competitor-analysis"
  | "website-audit"
  | "on-page-seo"
  | "technical-seo"
  | "content-analyzer"
  | "writing-assistant"
  | "speed-checker"
  | "sitemap-generator"
  | "robots-tester"
  | "schema-generator"
  | "meta-generator"
  | "broken-links"
  | "url-analyzer"
  | "seo-reports"
  | "projects"
  | "billing"
  | "admin-panel"
  | "settings";

export type KeywordIntent = "Informational" | "Commercial" | "Transactional" | "Navigational";

export type KeywordCategory = "related" | "questions" | "longtail" | "clusters";

export interface KeywordIdea {
  keyword: string;
  cluster: string;
  intent: KeywordIntent;
  volume: number;
  kd: number;
  cpc: number;
  trend: number[]; // 6 points 0..100
  serpFeatures: string[];
  category: KeywordCategory;
  source?: "live" | "demo";
}

export interface SerpCompetitorRow {
  position: number;
  title: string;
  url: string;
  domain: string;
  authority: number;
  referringDomains: number;
  estimatedTraffic: number;
  wordCount: number;
  isProjectDomain?: boolean;
}

export interface SerpOverviewData {
  keyword: string;
  intent: KeywordIntent;
  country: string;
  device: "Desktop" | "Mobile";
  usVolume: number;
  globalVolume: number;
  kd: number;
  kdLabel: "Easy" | "Medium" | "Hard";
  referringDomainsNeeded: number;
  cpc: number;
  competition: number;
  serpFeatures: string[];
  monthlyTrend: number[]; // 12 months
  countryBreakdown: Array<{ country: string; volume: number; share: number }>;
  topPages: SerpCompetitorRow[];
  aiSummary?: string;
  dataAccuracyTier?: string;
  source: "live" | "demo";
}

export type IssueSeverity = "Critical" | "Warning" | "Notice";

export interface AuditIssue {
  id: string;
  severity: IssueSeverity;
  title: string;
  affectedCount: number;
  urls: string[];
  fix: string;
  resolved?: boolean;
  aiFixSnippet?: string;
}

export interface PageCrawlSnapshot {
  url: string;
  finalUrl: string;
  statusCode: number;
  responseTimeMs: number;
  redirectHops: number;
  isHttps: boolean;
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescriptionLength: number;
  canonical: string;
  robotsMeta: string;
  viewport: string;
  lang: string;
  h1Count: number;
  h1Texts: string[];
  h2Count: number;
  wordCount: number;
  imageCount: number;
  imagesMissingAlt: number;
  internalLinks: string[];
  externalLinks: string[];
  mixedContentUrls: string[];
  schemaTypes: string[];
  ogTags: Record<string, string>;
  hasRobotsTxt: boolean;
  robotsTxtContent?: string;
  hasSitemapXml: boolean;
  sitemapUrlCount?: number;
  brokenLinks: Array<{ url: string; status: number }>;
}

export interface CrawledPageRow {
  url: string;
  statusCode: number;
  responseTimeMs: number;
  title: string;
  titleLength: number;
  metaDescriptionLength: number;
  h1Count: number;
  wordCount: number;
  imagesMissingAlt: number;
  hasCanonical: boolean;
  schemaTypes: string[];
}

export interface SiteAuditResult {
  targetUrl: string;
  domain: string;
  crawledAt: string;
  urlsAnalyzed: number;
  healthScore: number;
  previousDelta: number;
  criticalCount: number;
  warningCount: number;
  noticeCount: number;
  passedChecks: number;
  issues: AuditIssue[];
  snapshot?: PageCrawlSnapshot;
  crawledPages?: CrawledPageRow[];
  telemetry?: {
    domainCreatedAt: string | null;
    domainAgeYears: number | null;
    registrar: string | null;
    ipAddresses: string[];
    hasIpv6: boolean;
    hasSpf: boolean;
    hasDmarc: boolean;
    openPageRank: number | null;
    openPageRankGlobalRank: string | null;
  };
  aiExecutiveSummary?: string;
  source: "live" | "demo";
}

export interface SpeedCheckResult {
  url: string;
  strategy: "desktop" | "mobile";
  performanceScore: number;
  seoScore: number;
  accessibilityScore: number;
  bestPracticesScore: number;
  lcp: string;
  cls: string;
  inpOrTbt: string;
  fcp: string;
  ttfb: string;
  opportunities: Array<{ title: string; savings: string; description: string }>;
  source: "live" | "fallback";
}

export interface DomainProfile {
  domain: string;
  organicTraffic: number;
  trafficDelta: string;
  organicKeywords: number;
  keywordsDelta: string;
  top3Keywords: number;
  authorityScore: number;
  authorityDelta: string;
  totalBacklinks: string;
  backlinksDelta: string;
  dofollowRatio: number;
  referringDomains: number;
  refDomainsDelta: string;
  newRefDomainsMonth: number;
  avgPosition: number;
  avgPositionDelta: string;
  trackedKeywordsCount: number;
  healthScore: number;
  healthDelta: string;
  urlsCrawled: number;
  technicalIssues: number;
  criticalIssues: number;
  warningsCount: number;
  trafficSeries: number[]; // 8 months
  impressionsSeries: number[];
  clicksSeries: number[];
  distribution: {
    top3: number;
    pos4_10: number;
    pos11_20: number;
    pos21_50: number;
    pos51_100: number;
  };
  backlinkMonths: Array<{ month: string; gained: number; lost: number }>;
  topKeywords: Array<{ keyword: string; intent: KeywordIntent; position: number; volume: number }>;
  topPages: Array<{ path: string; keywords: number; traffic: number }>;
  competitors: Array<{ domain: string; authority: number; traffic: string; overlap: string; isYou?: boolean }>;
  activities: Array<{ icon: string; tone: "success" | "primary" | "info" | "warning"; title: string; subtitle: string }>;
  source: "live" | "demo";
}

export interface TrackedKeyword {
  id: string;
  keyword: string;
  domain: string;
  position: number;
  previousPosition: number;
  volume: number;
  kd: number;
  url: string;
  updatedAt: string;
}
