"use client";

import React, { useState } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { AdminPanelView } from "@/components/AdminAndBillingViews";

export function AdminPageClient({
  currentUserId,
  adminEmail,
}: {
  currentUserId: string;
  adminEmail: string;
}) {
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="min-h-screen bg-light-background text-light-on-surface flex flex-col">
      <header className="sticky top-0 z-20 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-body-sm font-label text-light-on-surface-variant hover:text-light-primary"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Back to RankPulse Suite</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex font-mono text-mono-sm text-light-on-surface-variant">
            {adminEmail}
          </span>
          <UserButton />
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
        <AdminPanelView currentUserId={currentUserId} onToast={showToast} />
      </main>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-light-inverse-surface text-light-inverse-on-surface px-4 py-3 rounded-md shadow-lg flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-[18px] text-light-inverse-primary">
            check_circle
          </span>
          <span className="font-body text-body-sm">{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
