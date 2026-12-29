import { NextRequest, NextResponse } from "next/server";
import { verifySingleBacklinkHtml } from "@/lib/backlinkVerifier";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const sourceUrl = String(body?.sourceUrl || "").trim();
    const targetDomain = String(body?.targetDomain || "").trim();
    if (!sourceUrl || !targetDomain) {
      return NextResponse.json(
        { error: "Both sourceUrl and targetDomain are required." },
        { status: 400 }
      );
    }

    const result = await verifySingleBacklinkHtml({ sourceUrl, targetDomain });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Live backlink check failed." },
      { status: 422 }
    );
  }
}
