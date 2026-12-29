import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { metric } from "@vercel/functions";
import { requireAdminUser, type UserPlan, type UserRole } from "@/lib/adminAuth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const startedAt = performance.now();
  try {
    const check = await requireAdminUser();
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const { userId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const client = await clerkClient();

    if (body?.action === "ban") {
      if (userId === check.user.id) {
        return NextResponse.json({ error: "You cannot suspend your own admin account." }, { status: 400 });
      }
      await client.users.banUser(userId);
      metric("admin.users.updated", 1, { outcome: "success", action: "ban" });
      return NextResponse.json({ ok: true, banned: true });
    }

    if (body?.action === "unban") {
      await client.users.unbanUser(userId);
      metric("admin.users.updated", 1, { outcome: "success", action: "unban" });
      return NextResponse.json({ ok: true, banned: false });
    }

    const targetUser = await client.users.getUser(userId);
    const currentMeta = (targetUser.publicMetadata || {}) as Record<string, unknown>;
    const nextMeta: Record<string, unknown> = { ...currentMeta };

    if (body?.plan && ["free", "pro", "enterprise"].includes(body.plan)) {
      nextMeta.plan = body.plan as UserPlan;
    }

    if (body?.role && ["admin", "user"].includes(body.role)) {
      if (userId === check.user.id && body.role !== "admin") {
        return NextResponse.json(
          { error: "You cannot remove your own admin role." },
          { status: 400 }
        );
      }
      nextMeta.role = body.role as UserRole;
    }

    await client.users.updateUserMetadata(userId, {
      publicMetadata: nextMeta,
    });

    metric("admin.users.updated", 1, { outcome: "success", action: "metadata" });
    return NextResponse.json({ ok: true, publicMetadata: nextMeta });
  } catch (err) {
    metric("admin.users.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user" },
      { status: 500 }
    );
  } finally {
    metric("admin.users.update_duration_ms", Math.round(performance.now() - startedAt));
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const check = await requireAdminUser();
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const { userId } = await context.params;
    if (userId === check.user.id) {
      return NextResponse.json(
        { error: "You cannot delete your own admin account." },
        { status: 400 }
      );
    }

    const client = await clerkClient();
    await client.users.deleteUser(userId);
    metric("admin.users.deleted", 1, { outcome: "success" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    metric("admin.users.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete user" },
      { status: 500 }
    );
  }
}
