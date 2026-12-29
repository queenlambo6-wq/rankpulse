import dns from "node:dns/promises";
import { httpRequest } from "@/lib/httpClient";

export interface DomainTelemetry {
  domain: string;
  ipAddresses: string[];
  hasIpv6: boolean;
  mxRecords: string[];
  hasSpf: boolean;
  hasDmarc: boolean;
  domainCreatedAt: string | null;
  domainAgeYears: number | null;
  registrar: string | null;
  openPageRank: number | null; // 0..100 scaled from 0..10
  openPageRankGlobalRank: string | null;
}

export async function fetchOpenPageRank(
  domain: string,
  apiKey?: string | null
): Promise<{ score: number | null; globalRank: string | null }> {
  const key = apiKey?.trim() || process.env.OPENPAGERANK_API_KEY?.trim() || "";
  if (!key) return { score: null, globalRank: null };

  try {
    const clean = domain.replace(/^www\./i, "").toLowerCase();
    const res = await httpRequest(
      `https://openpagerank.com/api/v1.0/getPageRank?domains[]=${encodeURIComponent(clean)}`,
      {
        method: "GET",
        headers: { "API-OPR": key },
        timeoutMs: 6000,
      }
    );
    if (!res.ok) return { score: null, globalRank: null };
    const json = JSON.parse(res.body);
    const entry = json?.response?.[0];
    if (entry && typeof entry.page_rank_decimal === "number") {
      return {
        score: Math.round(entry.page_rank_decimal * 10),
        globalRank: entry.rank ? String(entry.rank) : null,
      };
    }
  } catch {
    // ignore OPR errors
  }
  return { score: null, globalRank: null };
}

async function fetchRdapInfo(
  domain: string
): Promise<{ createdAt: string | null; ageYears: number | null; registrar: string | null }> {
  try {
    const clean = domain.replace(/^www\./i, "").toLowerCase();
    // Extract apex domain (best effort for 2-part TLDs)
    const parts = clean.split(".");
    const apex = parts.length > 2 ? parts.slice(-2).join(".") : clean;

    const res = await httpRequest(`https://rdap.org/domain/${encodeURIComponent(apex)}`, {
      method: "GET",
      headers: {
        Accept: "application/rdap+json, application/json",
        "User-Agent": "RankPulseSEO/1.0",
      },
      timeoutMs: 5500,
      maxBytes: 200_000,
    });
    if (!res.ok) return { createdAt: null, ageYears: null, registrar: null };

    const json = JSON.parse(res.body);
    let createdAt: string | null = null;
    if (Array.isArray(json?.events)) {
      const regEvent = json.events.find(
        (e: { eventAction?: string; eventDate?: string }) =>
          e.eventAction === "registration" || e.eventAction === "registered"
      );
      if (regEvent?.eventDate) createdAt = String(regEvent.eventDate).split("T")[0];
    }

    let ageYears: number | null = null;
    if (createdAt) {
      const ms = Date.now() - new Date(createdAt).getTime();
      if (Number.isFinite(ms) && ms > 0) {
        ageYears = Number((ms / (365.25 * 24 * 60 * 60 * 1000)).toFixed(1));
      }
    }

    let registrar: string | null = null;
    if (Array.isArray(json?.entities)) {
      const regEntity = json.entities.find(
        (e: { roles?: string[] }) => Array.isArray(e.roles) && e.roles.includes("registrar")
      );
      const vcard = regEntity?.vcardArray?.[1];
      if (Array.isArray(vcard)) {
        const fn = vcard.find((row: unknown[]) => row?.[0] === "fn");
        if (fn?.[3]) registrar = String(fn[3]);
      }
    }

    return { createdAt, ageYears, registrar };
  } catch {
    return { createdAt: null, ageYears: null, registrar: null };
  }
}

export async function collectDomainTelemetry(
  rawDomain: string,
  openPageRankKey?: string | null
): Promise<DomainTelemetry> {
  const domain = rawDomain
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .toLowerCase();

  const [aRecs, aaaaRecs, mxRecs, txtRecs, dmarcRecs, rdap, opr] = await Promise.all([
    dns.resolve4(domain).catch(() => [] as string[]),
    dns.resolve6(domain).catch(() => [] as string[]),
    dns.resolveMx(domain).catch(() => [] as Array<{ exchange: string }>),
    dns.resolveTxt(domain).catch(() => [] as string[][]),
    dns.resolveTxt(`_dmarc.${domain}`).catch(() => [] as string[][]),
    fetchRdapInfo(domain),
    fetchOpenPageRank(domain, openPageRankKey),
  ]);

  const flatTxt = txtRecs.map((chunks) => chunks.join("")).join("\n");
  const flatDmarc = dmarcRecs.map((chunks) => chunks.join("")).join("\n");

  return {
    domain,
    ipAddresses: aRecs.slice(0, 4),
    hasIpv6: aaaaRecs.length > 0,
    mxRecords: mxRecs.slice(0, 4).map((m) => m.exchange),
    hasSpf: /v=spf1/i.test(flatTxt),
    hasDmarc: /v=DMARC1/i.test(flatDmarc),
    domainCreatedAt: rdap.createdAt,
    domainAgeYears: rdap.ageYears,
    registrar: rdap.registrar,
    openPageRank: opr.score,
    openPageRankGlobalRank: opr.globalRank,
  };
}
