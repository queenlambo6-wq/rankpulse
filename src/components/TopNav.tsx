"use client";

import React, { useState } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import type { NavSectionId } from "@/types/seo";

interface TopNavUser {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "user";
  plan: "free" | "pro" | "enterprise";
}

interface TopNavProps {
  projects: string[];
  activeProject: string;
  onSelectProject: (domain: string) => void;
  dateRange: "30d" | "90d" | "12m";
  onChangeDateRange: (range: "30d" | "90d" | "12m") => void;
  onGlobalSearch: (query: string) => void;
  onOpenMobileMenu: () => void;
  dataSource: "live" | "demo";
  aiConnected: boolean | null;
  notifications: Array<{ title: string; subtitle: string }>;
  onNavigate: (section: NavSectionId) => void;
  currentUser: TopNavUser | null;
}

export function TopNav({
  projects,
  activeProject,
  onSelectProject,
  dateRange,
  onChangeDateRange,
  onGlobalSearch,
  onOpenMobileMenu,
  dataSource,
  aiConnected,
  notifications,
  onNavigate,
  currentUser,
}: TopNavProps) {
  const [searchInput, setSearchInput] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    onGlobalSearch(searchInput.trim());
    setSearchInput("");
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 lg:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            menu
          </span>
        </button>

        {/* Project / Website Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="project-select" className="sr-only">
            Active website project
          </label>
          <select
            id="project-select"
            value={activeProject}
            onChange={(e) => {
              if (e.target.value === "__manage__") {
                onNavigate("projects");
              } else {
                onSelectProject(e.target.value);
              }
            }}
            className="rounded bg-light-surface-container-low border border-light-outline-variant text-label-lg font-label text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
            <option value="__manage__">+ Add / Manage Domains...</option>
          </select>

          {/* Date Range Selector */}
          <label htmlFor="date-range-select" className="sr-only">
            Date range
          </label>
          <select
            id="date-range-select"
            value={dateRange}
            onChange={(e) => onChangeDateRange(e.target.value as "30d" | "90d" | "12m")}
            className="hidden sm:block rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
          </select>
        </div>
      </div>

      {/* Global Search Bar */}
      <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-md">
        <label className="relative flex items-center w-full">
          <span className="sr-only font-label text-label-lg">
            Search domains, keywords, or tools
          </span>
          <span
            className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Enter domain (e.g. vercel.com) or keyword & press Enter..."
            className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </label>
      </form>

      {/* Right Utilities */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Live AI / Data Status Indicator */}
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          title="View API Key & Live Crawler Settings"
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full cursor-pointer transition-colors duration-state-change ${
            dataSource === "live"
              ? "bg-success-container text-on-success-container"
              : aiConnected
              ? "bg-light-secondary-container text-light-on-secondary-container"
              : "bg-info-container text-on-info-container"
          }`}
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            {dataSource === "live"
              ? "verified"
              : aiConnected
              ? "bolt"
              : "info"}
          </span>
          <span className="font-label text-label-sm">
            {dataSource === "live"
              ? "Live Crawl + AI"
              : aiConnected
              ? "AI Ready • Demo View"
              : "Demo Data"}
          </span>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Notifications (${notifications.length} unread)`}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              notifications
            </span>
            {notifications.length > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm tabular-nums"
              >
                {notifications.length}
              </span>
            ) : null}
          </button>

          {notifOpen ? (
            <div className="absolute right-0 mt-2 w-80 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg p-4 z-50">
              <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant">
                <span className="font-title text-title-md text-light-on-surface">
                  Notifications
                </span>
                <span className="font-label text-label-sm text-light-primary">
                  {notifications.length} updates
                </span>
              </div>
              <ul className="divide-y divide-light-outline-variant text-body-sm max-h-64 overflow-y-auto">
                {notifications.map((n, idx) => (
                  <li key={idx} className="py-2.5 flex flex-col gap-0.5">
                    <span className="font-semibold text-light-on-surface">{n.title}</span>
                    <span className="text-light-on-surface-variant">{n.subtitle}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* User Profile / Auth Controls */}
        {currentUser ? (
          <div className="flex items-center gap-2.5 pl-2 border-l border-light-outline-variant">
            {currentUser.role === "admin" ? (
              <button
                type="button"
                onClick={() => onNavigate("admin-panel")}
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">admin_panel_settings</span>
                <span>Admin</span>
              </button>
            ) : null}
            <UserButton />
            <div className="hidden xl:flex flex-col text-left">
              <span className="font-label text-label-lg text-light-on-surface leading-tight max-w-[140px] truncate">
                {currentUser.fullName}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant leading-tight capitalize">
                {currentUser.role === "admin" ? "Owner • Admin" : `${currentUser.plan} Plan`}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 pl-2 border-l border-light-outline-variant">
            <Link
              href="/sign-in"
              className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm"
            >
              Sign Up Free
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
