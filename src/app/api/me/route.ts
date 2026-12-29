import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/adminAuth";

export async function GET() {
  try {
    const ctx = await getCurrentUserContext();
    return NextResponse.json(ctx);
  } catch (err) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        error: err instanceof Error ? err.message : "Failed to load user session",
      },
      { status: 200 }
    );
  }
}
