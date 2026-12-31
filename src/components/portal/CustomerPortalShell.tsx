"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";

export type PortalSectionKey =
  | "overview"
  | "schedule"
  | "requests"
  | "history"
  | "areas"
  | "profile"
  | "payments"
  | "bills"
  | "pay"
  | "notifications"
  | "support";

interface CustomerPortalShellProps {
  activeSection: PortalSectionKey;
  onSelectSection: (section: PortalSectionKey) => void;
  customerName: string;
  customerNumber: string;
  avatarUrl?: string | null;
  authProvider?: string;
  unreadNotifications: number;
  onSignOut: () => void;
  children: ReactNode;
}

interface PortalNavItem {
  key: PortalSectionKey;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface PortalNavGroup {
  label: string;
  items: PortalNavItem[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const iconClass = "h-[18px] w-[18px] shrink-0";

export function CustomerPortalShell({
  activeSection,
  onSelectSection,
  customerName,
  customerNumber,
  avatarUrl,
  authProvider,
  unreadNotifications,
  onSignOut,
  children,
}: CustomerPortalShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navGroups: PortalNavGroup[] = [
    {
      label: "OVERVIEW",
      items: [
        {
          key: "overview",
          label: "Dashboard",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          ),
        },
      ],
    },
    {
      label: "WASTE COLLECTION",
      items: [
        {
          key: "schedule",
          label: "My Collection Schedule",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          key: "requests",
          label: "Collection Requests",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              <rect x="3" y="3" width="18" height="18" rx="3" />
            </svg>
          ),
        },
        {
          key: "history",
          label: "Collection History",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3 3v5h5M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
        },
        {
          key: "areas",
          label: "Operating Areas",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
              <circle cx="12" cy="11" r="2.2" />
            </svg>
          ),
        },
      ],
    },
    {
      label: "ACCOUNT MANAGEMENT",
      items: [
        {
          key: "profile",
          label: "My Account",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.6-3.6 4.7-5 8-5s6.4 1.4 8 5" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          key: "payments",
          label: "Payment History",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M2 10h20M6 15h4" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          key: "bills",
          label: "Invoices and Receipts",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" strokeLinejoin="round" />
              <path d="M9 8h6M9 12h6M9 16h3" strokeLinecap="round" />
            </svg>
          ),
        },
      ],
    },
    {
      label: "SUPPORT",
      items: [
        {
          key: "notifications",
          label: "Notifications",
          badge: unreadNotifications,
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
            </svg>
          ),
        },
        {
          key: "support",
          label: "Help and Support",
          icon: (
            <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.2-2.3 3.7" strokeLinecap="round" />
              <circle cx="12" cy="17.2" r="0.6" fill="currentColor" />
            </svg>
          ),
        },
      ],
    },
  ];

  function handleNavClick(key: PortalSectionKey) {
    onSelectSection(key);
    setMobileOpen(false);
  }

  function sidebarContent(compact: boolean) {
    return (
      <div className="flex h-full flex-col">
        {/* Top brand + collapse control */}
        <div
          className="flex items-center justify-between gap-2 border-b px-4 py-4"
          style={{ borderColor: "var(--glass-border-dark)" }}
        >
          <button
            type="button"
            onClick={() => handleNavClick("overview")}
            className="text-left focus-visible:rounded-lg"
            aria-label="invcflow Customer Portal Dashboard"
          >
            <BrandLogo variant={compact ? "icon" : "compact"} tone="light" />
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed((c) => !c)}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:bg-white/10 lg:inline-flex"
            style={{
              borderColor: "var(--glass-border-dark)",
              color: "var(--color-text-muted)",
            }}
          >
            <svg
              className={`h-4 w-4 transition-transform duration-200 ${compact ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {/* Grouped navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Customer portal navigation">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!compact && (
                <p
                  className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: "var(--color-text-subtle)" }}
                >
                  {group.label}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive =
                    activeSection === item.key ||
                    (item.key === "bills" && activeSection === "pay");
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.key)}
                        title={compact ? item.label : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-all duration-150 ${
                          isActive
                            ? "eco-nav-active"
                            : "border border-transparent text-[#D5E1EF]/85 hover:bg-white/10 hover:text-white"
                        } ${compact ? "justify-center px-2" : ""}`}
                      >
                        {item.icon}
                        {!compact && (
                          <span className="flex-1 truncate">{item.label}</span>
                        )}
                        {!compact && item.badge !== undefined && item.badge > 0 && (
                          <span className="font-mono-numeric rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom customer profile & sign out */}
        <div
          className="border-t p-3"
          style={{ borderColor: "var(--glass-border-dark)" }}
        >
          <div
            className={`rounded-xl border p-2.5 ${compact ? "flex flex-col items-center gap-2" : "space-y-2.5"}`}
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.06)",
              borderColor: "var(--glass-border-dark)",
            }}
          >
            <div className={`flex items-center gap-2.5 ${compact ? "justify-center" : ""}`}>
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={customerName || "Customer"}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-full border object-cover"
                  style={{ borderColor: "rgba(255, 255, 255, 0.28)" }}
                />
              ) : (
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{
                    backgroundColor: "rgba(130, 148, 169, 0.35)",
                    border: "1px solid rgba(255, 255, 255, 0.25)",
                  }}
                >
                  {getInitials(customerName)}
                </span>
              )}
              {!compact && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">
                    {customerName || "Customer"}
                  </p>
                  <p
                    className="font-mono-numeric truncate text-[11px]"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    {customerNumber || "—"}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium text-[#D5E1EF] transition-colors hover:bg-white/12 hover:text-white ${
                compact ? "px-2" : ""
              }`}
              style={{ borderColor: "var(--glass-border-dark)" }}
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" />
                <path d="m16 17 5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {!compact && <span>Sign out</span>}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      {/* Desktop sidebar */}
      <aside
        className={`eco-sidebar hidden shrink-0 border-r transition-[width] duration-300 ease-out lg:block ${
          isCollapsed ? "w-20" : "w-[264px]"
        }`}
        style={{ borderColor: "var(--glass-border-dark)" }}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(isCollapsed)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="eco-animate-backdrop fixed inset-0 bg-[#171D26]/55 backdrop-blur-[3px]"
          />
          <aside
            className="eco-sidebar eco-animate-drawer relative z-10 h-full w-72 max-w-[85vw] border-r"
            style={{ borderColor: "var(--glass-border-dark)" }}
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main area with frosted glass top bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-nav sticky top-0 z-30 border-b print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border lg:hidden"
                style={{
                  borderColor: "var(--color-border)",
                  backgroundColor: "var(--color-surface)",
                  color: "var(--color-text)",
                }}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
              </button>
              <span className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>
                Customer Self-Service Portal
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectSection("notifications")}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:bg-[#D5E1EF]/45"
                style={{
                  borderColor: "var(--color-border)",
                  backgroundColor: "var(--color-surface)",
                  color: "var(--color-text-muted)",
                }}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
                </svg>
                {unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#171D26] px-1 text-[10px] font-bold text-white">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {authProvider !== "google" && (
                <Link
                  href="/portal/change-password"
                  className="eco-btn-secondary hidden px-3 py-2 text-xs sm:inline-flex"
                >
                  Change Password
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
