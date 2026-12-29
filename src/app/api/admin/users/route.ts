import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { metric } from "@vercel/functions";
import {
  isUserAdminFromRecord,
  normalizePlan,
  requireAdminUser,
  type ManagedUserRecord,
} from "@/lib/adminAuth";

export async function GET() {
  const startedAt = performance.now();
  try {
    const check = await requireAdminUser();
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const client = await clerkClient();
    const list = await client.users.getUserList({
      limit: 100,
      orderBy: "-created_at",
    });

    const users: ManagedUserRecord[] = list.data.map((u) => {
      const emails = u.emailAddresses.map((e) => e.emailAddress);
      const primaryEmail =
        u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ||
        emails[0] ||
        "";
      const meta = (u.publicMetadata || {}) as Record<string, unknown>;
      const isAdmin = isUserAdminFromRecord({ emails, publicMetadata: meta });
      const providers = u.externalAccounts.map((acc) => acc.provider);
      if (providers.length === 0) providers.push("email");

      return {
        id: u.id,
        email: primaryEmail,
        fullName:
          [u.firstName, u.lastName].filter(Boolean).join(" ") ||
          primaryEmail.split("@")[0] ||
          "User",
        imageUrl: u.imageUrl,
        role: isAdmin ? "admin" : "user",
        plan: normalizePlan(meta.plan),
        banned: Boolean(u.banned),
        providers,
        createdAt: u.createdAt,
        lastSignInAt: u.lastSignInAt,
      };
    });

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const stats = {
      totalUsers: list.totalCount,
      googleUsers: users.filter((u) =>
        u.providers.some((p) => p.toLowerCase().includes("google"))
      ).length,
      paidUsers: users.filter((u) => u.plan === "pro" || u.plan === "enterprise").length,
      bannedUsers: users.filter((u) => u.banned).length,
      recentSignups7d: users.filter((u) => u.createdAt >= sevenDaysAgo).length,
    };

    metric("admin.users.listed", 1, { outcome: "success" });
    return NextResponse.json({ users, stats });
  } catch (err) {
    metric("admin.users.listed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch users" },
      { status: 500 }
    );
  } finally {
    metric("admin.users.duration_ms", Math.round(performance.now() - startedAt));
  }
}
