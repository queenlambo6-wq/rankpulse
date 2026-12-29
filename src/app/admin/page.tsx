import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/adminAuth";
import { AdminPageClient } from "@/components/AdminPageClient";

export default async function AdminPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx.authenticated || !ctx.user) {
    redirect("/sign-in");
  }

  if (ctx.user.role !== "admin") {
    return (
      <div className="min-h-screen bg-light-background flex flex-col items-center justify-center p-6 text-center gap-3">
        <span className="material-symbols-outlined text-[40px] text-light-error">
          admin_panel_settings
        </span>
        <h1 className="font-headline text-headline-md text-light-on-surface">
          Admin Access Required
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Signed in as <strong className="font-mono">{ctx.user.email}</strong>. This account does
          not have owner/admin privileges.
        </p>
        <Link
          href="/"
          className="mt-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
        >
          Back to SEO Dashboard
        </Link>
      </div>
    );
  }

  return <AdminPageClient currentUserId={ctx.user.id} adminEmail={ctx.user.email} />;
}
