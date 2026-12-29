# RankPulse — OpenSEO Enterprise Intelligence Suite

RankPulse is an all-in-one enterprise SEO intelligence web application built with **Next.js App Router**, **Tailwind CSS**, **Google Autocomplete & PageSpeed Insights**, a real-time **HTTP/HTML Technical SEO Crawler**, and **Gemini 2.5 Flash AI SEO Intelligence**.

## Key Capabilities

- **SEO Intelligence Dashboard & Domain Overview**: 8 executive KPI cards, interactive Traffic/Impressions/Clicks SVG trend charts, Keyword Distribution, Backlink Growth, Website Health Gauge, Competitor Matrix, and live domain analyzer.
- **Live AI Keyword Research, Keyword Magic & Difficulty Checker**: Combines live Google Autocomplete discovery with AI search volume, KD%, CPC, intent classification, topic clustering, filters, and CSV export.
- **SERP Analysis & Rank Tracker**: 12-month volume trends, global country breakdown, AI SERP ranking strategy, top-10 organic competitors, and daily keyword tracking.
- **Live Website Technical SEO Audit**: Real-time HTTP/HTML crawler checking status codes, TTFB latency, redirect chains, HTTPS/mixed content, titles, meta descriptions, canonicals, `<h1>`/`<h2>` headings, image `alt` attributes, JSON-LD schema, `robots.txt`, `sitemap.xml`, broken internal links, and one-click AI code fixes.
- **SEO Writing Assistant, Content Analyzer & Website Speed Checker**: Live content scoring, AI content briefs, semantic entity suggestions, and Google PageSpeed Insights Core Web Vitals (LCP, CLS, TBT, FCP, TTFB).
- **Developer SEO Tools**: XML Sitemap Generator, Robots.txt Crawl Tester, JSON-LD Schema Markup Generator, and Meta Tag / SERP Snippet Generator.

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Pull environment variables from Vercel (or copy .env.example to .env.local)
vercel env pull .env.local

# 3. Start local development server
npm run dev
```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Powers live AI keyword clustering, SERP intelligence, domain profiling, content briefs, and technical fix snippets |
| `PAGESPEED_API_KEY` | Optional | Higher rate-limit quota for Google PageSpeed Insights v5 Core Web Vitals checks |
