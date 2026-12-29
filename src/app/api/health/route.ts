import { NextRequest, NextResponse } from "next/server";
import { verifyGeminiKeyStatus } from "@/lib/geminiSeo";
import { resolveProviderCredentials } from "@/lib/seoProviders";

export async function GET(req: NextRequest) {
  const override = req.headers.get("x-gemini-api-key");
  const status = await verifyGeminiKeyStatus(override);
  const creds = resolveProviderCredentials(req.headers);

  return NextResponse.json({
    ...status,
    providers: {
      gemini: status.connected,
      multiPageCrawler: true,
      rdapAndDns: true,
      serperGoogleSerp: Boolean(creds.serperApiKey),
      dataForSeo: Boolean(creds.dataForSeoLogin && creds.dataForSeoPassword),
      openPageRank: Boolean(creds.openPageRankApiKey),
    },
  });
}
