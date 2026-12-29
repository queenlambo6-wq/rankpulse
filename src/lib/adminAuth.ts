import { auth, clerkClient } from "@clerk/nextjs/server";

export type UserPlan = "free" | "pro" | "enterprise";
export type UserRole = "admin" | "user";

export interface ManagedUserRecord {
  id: string;
  email: string;
  fullName: string;
  imageUrl: string;
  role: UserRole;
  plan: UserPlan;
  banned: boolean;
  providers: string[];
  createdAt: number;
  lastSignInAt: number | null;
}

export function getConfiguredAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || "queenlambo6@gmail.com";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isUserAdminFromRecord(params: {
  emails: string[];
  publicMetadata?: Record<string, unknown> | null;
}): boolean {
  if (params.publicMetadata?.role === "admin") return true;
  const adminEmails = getConfiguredAdminEmails();
  return params.emails.some((e) => adminEmails.includes(e.toLowerCase()));
}

export function normalizePlan(val: unknown): UserPlan {
  if (val === "pro" || val === "enterprise") return val;
  return "free";
}

export async function getCurrentUserContext(): Promise<{
  authenticated: boolean;
  user: ManagedUserRecord | null;
}> {
  const { userId } = await auth();
  if (!userId) {
    return { authenticated: false, user: null };
  }

  const client = await clerkClient();
  const u = await client.users.getUser(userId);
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
    authenticated: true,
    user: {
      id: u.id,
      email: primaryEmail,
      fullName: [u.firstName, u.lastName].filter(Boolean).join(" ") || primaryEmail.split("@")[0] || "User",
      imageUrl: u.imageUrl,
      role: isAdmin ? "admin" : "user",
      plan: normalizePlan(meta.plan),
      banned: Boolean(u.banned),
      providers,
      createdAt: u.createdAt,
      lastSignInAt: u.lastSignInAt,
    },
  };
}

export async function requireAdminUser(): Promise<
  | { ok: true; user: ManagedUserRecord }
  | { ok: false; status: 401 | 403; error: string }
> {
  const ctx = await getCurrentUserContext();
  if (!ctx.authenticated || !ctx.user) {
    return { ok: false, status: 401, error: "Please sign in to access the Admin Panel." };
  }
  if (ctx.user.role !== "admin") {
    return { ok: false, status: 403, error: "Admin privileges are required for this action." };
  }
  return { ok: true, user: ctx.user };
}
