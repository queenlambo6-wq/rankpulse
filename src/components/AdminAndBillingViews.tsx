"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  imageUrl: string;
  role: "admin" | "user";
  plan: "free" | "pro" | "enterprise";
  banned: boolean;
  providers: string[];
  createdAt: number;
  lastSignInAt: number | null;
}

interface AdminStats {
  totalUsers: number;
  googleUsers: number;
  paidUsers: number;
  bannedUsers: number;
  recentSignups7d: number;
}

interface AdminPanelViewProps {
  currentUserId?: string;
  onToast: (msg: string) => void;
}

export function AdminPanelView({ currentUserId, onToast }: AdminPanelViewProps) {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<"all" | "free" | "pro" | "enterprise">("all");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not load users.");
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      setStats(data.stats || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (planFilter !== "all" && u.plan !== planFilter) return false;
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (q && !u.email.toLowerCase().includes(q) && !u.fullName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [users, search, planFilter, roleFilter]);

  const patchUser = async (
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Update failed");
      onToast(successMsg);
      await loadUsers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update user");
    } finally {
      setBusyUserId(null);
    }
  };

  const deleteUser = async (userId: string, email: string) => {
    if (!window.confirm(`Permanently delete user ${email}? This cannot be undone.`)) {
      return;
    }
    setBusyUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Delete failed");
      onToast(`Deleted user ${email}`);
      await loadUsers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete user");
    } finally {
      setBusyUserId(null);
    }
  };

  const exportUsersCsv = () => {
    const header = "Name,Email,Role,Plan,Status,Providers,Joined";
    const lines = filtered.map(
      (u) =>
        `"${u.fullName.replace(/"/g, '""')}","${u.email}","${u.role}","${u.plan}","${
          u.banned ? "Suspended" : "Active"
        }","${u.providers.join("; ")}","${new Date(u.createdAt).toISOString()}"`
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rankpulse-users-${Date.now()}.csv`;
    a.click();
    onToast(`Exported ${filtered.length} users to CSV`);
  };

  const fmtDate = (ts: number | null) =>
    ts
      ? new Date(ts).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Never";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Admin User &amp; Plan Control Panel
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              Owner Access
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage registered Google &amp; email users, assign Free/Pro/Enterprise tiers, suspend abusive accounts, and prepare for paid subscriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={exportUsersCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export Users CSV</span>
          </button>
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            <span>{loading ? "Refreshing..." : "Refresh Directory"}</span>
          </button>
        </div>
      </section>

      {/* Monetization Readiness Banner */}
      <section className="bg-light-secondary-container/45 border border-light-outline-variant rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-[22px] text-light-primary mt-0.5">
            payments
          </span>
          <div>
            <span className="font-label text-label-lg text-light-on-surface block">
              Free Launch Mode Active — Billing Ready
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              All new signups start on the <strong>Free</strong> plan while you grow your user base. Pre-assign <strong>Pro</strong> or <strong>Enterprise</strong> access to any user below — every plan tag is stored in Clerk metadata and ready for Stripe Checkout when you turn on paid billing.
            </p>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Total Registered Users
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {stats ? stats.totalUsers.toLocaleString() : "—"}
          </p>
          <span className="text-body-sm text-success">
            +{stats?.recentSignups7d ?? 0} in last 7 days
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Google Account Sign-Ins
          </span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
            {stats ? stats.googleUsers.toLocaleString() : "—"}
          </p>
          <span className="text-body-sm text-light-on-surface-variant">
            OAuth 2.0 verified accounts
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Pro / Enterprise Users
          </span>
          <p className="font-headline text-headline-lg text-light-primary tabular-nums mt-1">
            {stats ? stats.paidUsers.toLocaleString() : "—"}
          </p>
          <span className="text-body-sm text-light-on-surface-variant">
            Upgraded or VIP tier accounts
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">
            Suspended Accounts
          </span>
          <p className="font-headline text-headline-lg text-light-error tabular-nums mt-1">
            {stats ? stats.bannedUsers.toLocaleString() : "—"}
          </p>
          <span className="text-body-sm text-light-on-surface-variant">
            Blocked from API &amp; sign-in
          </span>
        </article>
      </section>

      {/* Filters */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-64 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:outline-none"
          />
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value as "all" | "free" | "pro" | "enterprise")}
            className="px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
          >
            <option value="all">All Plans</option>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "all" | "admin" | "user")}
            className="px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admins</option>
            <option value="user">Standard Users</option>
          </select>
        </div>
        <span className="text-body-sm text-light-on-surface-variant tabular-nums">
          Showing {filtered.length} of {users.length} users
        </span>
      </section>

      {/* Users Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
        {error ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[32px] text-light-error">lock</span>
            <p className="font-title text-title-md text-light-on-surface">{error}</p>
            <Link
              href="/sign-in"
              className="mt-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Sign In as Admin
            </Link>
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-body-sm text-light-on-surface-variant">
            Loading live user directory from Clerk...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-light-on-surface-variant">
            No registered users match the selected filters yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    User
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Auth Method
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Plan Tier
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Role
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant">
                    Joined / Last Active
                  </th>
                  <th className="px-4 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                    Controls
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {filtered.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const busy = busyUserId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-light-surface-container-low">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {u.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={u.imageUrl}
                              alt={u.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-light-outline-variant shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
                              {u.fullName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-light-on-surface truncate">
                                {u.fullName}
                              </span>
                              {u.banned ? (
                                <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                                  Suspended
                                </span>
                              ) : null}
                              {isSelf ? (
                                <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                                  You
                                </span>
                              ) : null}
                            </div>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant block truncate">
                              {u.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {u.providers.map((p) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm capitalize"
                            >
                              {p.replace(/^oauth_/, "")}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <select
                          disabled={busy}
                          value={u.plan}
                          onChange={(e) =>
                            patchUser(
                              u.id,
                              { plan: e.target.value },
                              `Updated ${u.email} to ${e.target.value.toUpperCase()} plan`
                            )
                          }
                          className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm"
                        >
                          <option value="free">Free</option>
                          <option value="pro">Pro ($29/mo)</option>
                          <option value="enterprise">Enterprise ($99/mo)</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5">
                        <select
                          disabled={busy || isSelf}
                          value={u.role}
                          onChange={(e) =>
                            patchUser(
                              u.id,
                              { role: e.target.value },
                              `Updated ${u.email} role to ${e.target.value}`
                            )
                          }
                          className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm disabled:opacity-60"
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5 text-light-on-surface-variant tabular-nums">
                        <div>{fmtDate(u.createdAt)}</div>
                        <div className="text-label-sm">Last: {fmtDate(u.lastSignInAt)}</div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy || isSelf}
                            onClick={() =>
                              patchUser(
                                u.id,
                                { action: u.banned ? "unban" : "ban" },
                                u.banned ? `Restored ${u.email}` : `Suspended ${u.email}`
                              )
                            }
                            className={`px-2.5 py-1 rounded border font-label text-label-sm cursor-pointer disabled:opacity-40 ${
                              u.banned
                                ? "border-success text-success hover:bg-success-container"
                                : "border-warning text-warning hover:bg-warning-container"
                            }`}
                          >
                            {u.banned ? "Unban" : "Suspend"}
                          </button>
                          <button
                            type="button"
                            disabled={busy || isSelf}
                            onClick={() => deleteUser(u.id, u.email)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant text-light-error hover:bg-light-error-container font-label text-label-sm cursor-pointer disabled:opacity-40"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

interface BillingPlansViewProps {
  currentPlan: "free" | "pro" | "enterprise";
  isAuthenticated: boolean;
  onToast: (msg: string) => void;
}

export function BillingPlansView({
  currentPlan,
  isAuthenticated,
  onToast,
}: BillingPlansViewProps) {
  const plans = [
    {
      id: "free" as const,
      name: "Free Launch",
      price: "$0",
      cadence: "/ forever during beta",
      badge: currentPlan === "free" ? "Current Plan" : "Starter",
      desc: "Full access to technical audits, keyword discovery, SERP inspection, and developer SEO tools while we are in Free Launch.",
      features: [
        "Live Technical Website Audit Crawler",
        "AI Keyword Research & Clustering",
        "SERP Top-10 Competitor Analysis",
        "Sitemap, Robots.txt, Schema & Meta Generators",
      ],
    },
    {
      id: "pro" as const,
      name: "Pro Growth",
      price: "$29",
      cadence: "/ month (coming soon)",
      badge: currentPlan === "pro" ? "Active Plan" : "Most Popular",
      desc: "Built for freelancers, growth marketers, and agencies managing multiple client domains.",
      features: [
        "Unlimited Live Domain Crawls & Scheduled Monitoring",
        "500 Daily Rank-Tracked Keywords",
        "Unlimited AI Writing Assistant Briefs & Fixes",
        "White-Label Executive PDF & Markdown Reports",
      ],
    },
    {
      id: "enterprise" as const,
      name: "Agency Enterprise",
      price: "$99",
      cadence: "/ month (coming soon)",
      badge: currentPlan === "enterprise" ? "Active Plan" : "Teams",
      desc: "Dedicated crawl capacity, team seats, API access, and priority SLA for SEO agencies.",
      features: [
        "Everything in Pro Growth",
        "5,000 Tracked Keywords & Competitor Gap Alerts",
        "Multi-Seat Team Roles & Audit History",
        "Priority Support & Custom API Quotas",
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Plans &amp; Billing
          </h1>
          <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            Free During Early Access
          </span>
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant">
          RankPulse is currently free to use while in launch mode. Paid Pro &amp; Enterprise subscriptions are ready to activate soon.
        </p>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {plans.map((p) => {
          const isCurrent = p.id === currentPlan;
          return (
            <article
              key={p.id}
              className={`bg-light-surface-container-lowest border rounded-md p-6 shadow-sm flex flex-col justify-between gap-5 ${
                p.id === "pro" ? "border-light-primary" : "border-light-outline-variant"
              }`}
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-headline-sm text-light-on-surface">{p.name}</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      isCurrent
                        ? "bg-success-container text-on-success-container"
                        : "bg-light-secondary-container text-light-on-secondary-container"
                    }`}
                  >
                    {p.badge}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-headline text-display-lg-mobile text-light-on-surface tabular-nums">
                    {p.price}
                  </span>
                  <span className="text-body-sm text-light-on-surface-variant">{p.cadence}</span>
                </div>
                <p className="text-body-sm text-light-on-surface-variant">{p.desc}</p>
                <ul className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant text-body-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-[18px] text-success shrink-0">
                        check_circle
                      </span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {!isAuthenticated ? (
                <Link
                  href="/sign-up"
                  className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
                >
                  Sign Up Free with Google
                </Link>
              ) : isCurrent ? (
                <button
                  type="button"
                  disabled
                  className="w-full px-4 py-2.5 rounded bg-light-surface-container text-light-on-surface-variant font-label text-label-lg"
                >
                  Active Plan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onToast(
                      `You're on the ${p.name} early-access waitlist — paid checkout activates soon!`
                    )
                  }
                  className="w-full px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
                >
                  Join {p.name} Waitlist
                </button>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
