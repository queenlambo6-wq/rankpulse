"use client";

import React from "react";
import type { NavSectionId } from "@/types/seo";

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: string;
  badgeCount?: number;
}

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (id: NavSectionId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  criticalIssueCount: number;
  isAdmin?: boolean;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  criticalIssueCount,
  isAdmin = false,
}: SidebarProps) {
  const groups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: "Core",
      items: [
        { id: "overview", label: "Overview", icon: "grid_view" },
        { id: "seo-dashboard", label: "SEO Dashboard", icon: "dashboard" },
        { id: "domain-overview", label: "Domain Overview", icon: "language" },
      ],
    },
    {
      title: "Keywords & SERP",
      items: [
        { id: "keyword-research", label: "Keyword Research", icon: "manage_search" },
        { id: "keyword-magic", label: "Keyword Magic Tool", icon: "auto_awesome" },
        { id: "keyword-difficulty", label: "Keyword Difficulty Checker", icon: "speed" },
        { id: "rank-tracker", label: "Rank Tracker", icon: "trending_up" },
        { id: "serp-analysis", label: "SERP Analysis", icon: "troubleshoot" },
      ],
    },
    {
      title: "Links & Competitors",
      items: [
        { id: "backlink-checker", label: "Backlink Checker", icon: "link" },
        { id: "backlink-analytics", label: "Backlink Analytics", icon: "hub" },
        { id: "competitor-analysis", label: "Competitor Analysis", icon: "compare_arrows" },
      ],
    },
    {
      title: "Audit & Content",
      items: [
        {
          id: "website-audit",
          label: "Website Audit",
          icon: "fact_check",
          badgeCount: criticalIssueCount,
        },
        { id: "on-page-seo", label: "On-Page SEO Checker", icon: "checklist" },
        { id: "technical-seo", label: "Technical SEO", icon: "build" },
        { id: "content-analyzer", label: "Content SEO Analyzer", icon: "article" },
        { id: "writing-assistant", label: "SEO Writing Assistant", icon: "edit_note" },
        { id: "speed-checker", label: "Website Speed Checker", icon: "bolt" },
      ],
    },
    {
      title: "Developer Tools",
      items: [
        { id: "sitemap-generator", label: "Sitemap Generator", icon: "account_tree" },
        { id: "robots-tester", label: "Robots.txt Tester", icon: "smart_toy" },
        { id: "schema-generator", label: "Schema Markup Generator", icon: "code" },
        { id: "meta-generator", label: "Meta Tag Generator", icon: "sell" },
        { id: "broken-links", label: "Broken Link Checker", icon: "link_off" },
        { id: "url-analyzer", label: "URL Analyzer", icon: "travel_explore" },
      ],
    },
    {
      title: "Workspace",
      items: [
        { id: "seo-reports", label: "SEO Reports", icon: "summarize" },
        { id: "projects", label: "Projects", icon: "folder" },
        { id: "billing", label: "Plans & Billing", icon: "payments" },
        ...(isAdmin
          ? [{ id: "admin-panel" as NavSectionId, label: "Admin Panel", icon: "admin_panel_settings" }]
          : []),
        { id: "settings", label: "Settings", icon: "settings" },
      ],
    },
  ];

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen ? (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-light-inverse-surface/40 z-30 lg:hidden"
          aria-hidden="true"
        />
      ) : null}

      {/* Collapsible Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen ${
          collapsed ? "w-[72px]" : "w-64"
        } bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col transition-all duration-surface-enter ease-surface-enter ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } shrink-0`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-light-outline-variant flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick("seo-dashboard")}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                insights
              </span>
            </div>
            {!collapsed ? (
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-md text-light-on-surface leading-tight truncate">
                  RankPulse
                </span>
                <span className="font-label text-label-sm text-light-primary leading-tight truncate">
                  Free SEO Suite
                </span>
              </div>
            ) : null}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              dock_to_left
            </span>
          </button>
        </div>

        {/* Navigation List */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-5"
        >
          {groups.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              {!collapsed ? (
                <span className="px-2.5 pb-1 font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  {group.title}
                </span>
              ) : null}
              {group.items.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded transition-colors duration-state-change cursor-pointer text-left ${
                      isActive
                        ? "bg-light-secondary-container text-light-on-secondary-container font-semibold"
                        : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[18px] shrink-0 ${
                          isActive ? "text-light-primary" : ""
                        }`}
                        style={
                          isActive ? { fontVariationSettings: "'FILL' 1" } : undefined
                        }
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      {!collapsed ? (
                        <span
                          className={
                            isActive
                              ? "font-label text-label-lg truncate"
                              : "font-body text-body-sm truncate"
                          }
                        >
                          {item.label}
                        </span>
                      ) : null}
                    </span>

                    {!collapsed && typeof item.badgeCount === "number" && item.badgeCount > 0 ? (
                      <span className="font-label text-label-sm px-1.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container tabular-nums">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
