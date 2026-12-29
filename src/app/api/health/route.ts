import { NextRequest, NextResponse } from "next/server";
import { verifyGeminiKeyStatus } from "@/lib/geminiSeo";

export async function GET(req: NextRequest) {
  const override = req.headers.get("x-gemini-api-key");
  const status = await verifyGeminiKeyStatus(override);
  return NextResponse.json(status);
}
