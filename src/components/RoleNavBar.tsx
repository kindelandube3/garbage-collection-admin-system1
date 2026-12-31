"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import type {
  NavGroupKey,
  NavLabelKey,
  RoleNavItem,
  UserRole,
} from "@/lib/auth/roles";
import { STRINGS } from "@/lib/strings";

interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

interface MeResponse {
  user: SessionUser;
  navItems: RoleNavItem[];
}

const GROUP_ORDER: readonly NavGroupKey[] = [
  "overview",
  "operations",
  "fleet",
  "customers",
  "waste",
  "finance",
  "insights",
  "communication",
  "configuration",
];

function NavIcon({ name }: { name: NavLabelKey }) {
  const cls = "h-4 w-4 shrink-0";
  switch (name) {
    case "dashboard":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "tracking":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" strokeLinecap="round" />
        </svg>
      );
    case "schedules":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
        </svg>
      );
    case "requests":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M9 11l3 3L22 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" strokeLinecap="round" />
        </svg>
      );
    case "areas":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      );
    case "fleet":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="1" y="6" width="14" height="10" rx="1.5" />
          <path d="M15 9h4l3 3v4h-7V9Z" strokeLinejoin="round" />
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      );
    case "drivers":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" strokeLinecap="round" />
        </svg>
      );
    case "customers":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" strokeLinecap="round" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" strokeLinecap="round" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
        </svg>
      );
    case "complaints":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" strokeLinejoin="round" />
          <line x1="12" y1="9" x2="12" y2="13" strokeLinecap="round" />
          <line x1="12" y1="17" x2="12.01" y2="17" strokeLinecap="round" />
        </svg>
      );
    case "disposal":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "bills":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16l3-2 3 2 3-2 3 2 3-2V8l-5-6Z" strokeLinejoin="round" />
          <path d="M8 10h8M8 14h5" strokeLinecap="round" />
        </svg>
      );
    case "plans":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" strokeLinejoin="round" />
          <circle cx="7" cy="7" r="1.5" />
        </svg>
      );
    case "finance":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
          <path d="M2.5 10h19M7 15h4" strokeLinecap="round" />
        </svg>
      );
    case "analytics":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M3 3v18h18" strokeLinecap="round" />
          <path d="m7 15 4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "notifications":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" />
        </svg>
      );
    case "messages":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" strokeLinejoin="round" />
        </svg>
      );
    case "whatsappInbox":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M22 12c0-4.71-3.69-8.55-8.29-8.7a4 4 0 0 0-1.16 0C9.69 3.45 6 7.29 6 12c0 4.42 3.26 8.06 7.44 7.94-.33.04-.67.06-1.02.06-2.47 0-4.84-.82-6.64-2.22M20 12c0 .78-.09 1.53-.23 2.25a1 1 0 0 1-.14.23A1 1 0 0 1 19.5 15c-.52 0-1-.34-1-.85v-3.5c0-.51.48-.85 1-.85a1 1 0 0 1 .14.23A9 9 0 0 0 20 12ZM7 10c0-2.21.84-4.31 2.24-5.81a1 1 0 0 1 .14-.23A1 1 0 0 1 9.5 4c.52 0 1 .34 1 .85v3.5c0 .51-.48.85-1 .85a1 1 0 0 1-.14-.23A9 9 0 0 0 7 10Z" strokeLinejoin="round" />
        </svg>
      );
    case "settings":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case "admin":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M12 3 4.5 6.5v5.2c0 4.8 3.2 8.4 7.5 9.8 4.3-1.4 7.5-5 7.5-9.8V6.5L12 3Z" />
          <path d="m9.5 12.2 1.8 1.8 3.5-3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function RoleNavBar({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<MeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (!response.ok) {
          if (active) setSession(null);
          return;
        }
        const data = (await response.json()) as MeResponse;
        if (active) setSession(data);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    router.push(`/customers?search=${encodeURIComponent(q)}`);
  }

  const groupedNav = GROUP_ORDER.map((groupKey) => ({
    groupKey,
    items: (session?.navItems || []).filter((item) => item.group === groupKey),
  })).filter((g) => g.items.length > 0);

  const sidebarContent = (compactMode: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className="flex shrink-0 items-center justify-between border-b px-4 py-4"
        style={{ borderColor: "var(--color-border)" }}
      >
        <Link
          href="/dashboard"
          aria-label={compactMode ? "invcflow Dashboard" : undefined}
          className="rounded-lg"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo variant={compactMode ? "icon" : "compact"} tone="light" />
        </Link>

        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          aria-label={
            compactMode
              ? STRINGS.shell.expandSidebar
              : STRINGS.shell.collapseSidebar
          }
          className="hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors lg:inline-flex"
          style={{
            borderColor: "var(--color-border)",
            color: "var(--color-text-muted)",
            backgroundColor: "var(--color-surface)",
          }}
        >
          <svg
            className={`h-4 w-4 transition-transform ${compactMode ? "rotate-180" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label={STRINGS.shell.closeMenu}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border lg:hidden"
          style={{
            borderColor: "var(--color-border)",
            color: "var(--color-text-muted)",
          }}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <nav
        aria-label="Workspace navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {isLoading && (
          <p
            className="px-3 py-2 text-xs"
            style={{ color: "var(--color-text-muted)" }}
          >
            {STRINGS.auth.loadingNav}
          </p>
        )}

        {!isLoading &&
          groupedNav.map((group) => (
            <div key={group.groupKey}>
              {!compactMode && (
                <p
                  className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "var(--color-text-subtle)" }}
                >
                  {STRINGS.navGroups[group.groupKey]}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={
                          compactMode ? STRINGS.nav[item.labelKey] : undefined
                        }
                        aria-label={
                          compactMode ? STRINGS.nav[item.labelKey] : undefined
                        }
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                          isActive
                            ? "eco-nav-active"
                            : "border border-transparent hover:border-[var(--color-border)] hover:bg-[var(--color-surface)]"
                        }`}
                        style={{
                          color: isActive
                            ? "var(--color-text)"
                            : "var(--color-text-muted)",
                        }}
                      >
                        <span
                          style={{
                            color: isActive
                              ? "var(--color-text)"
                              : "var(--color-text-muted)",
                          }}
                        >
                          <NavIcon name={item.labelKey} />
                        </span>
                        {!compactMode && (
                          <span className="truncate">
                            {STRINGS.nav[item.labelKey]}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </nav>

      {session && (
        <div
          className="shrink-0 border-t p-3"
          style={{ borderColor: "var(--color-border)" }}
        >
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-border)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={{
                  backgroundColor: "var(--color-primary-tint)",
                  color: "var(--color-primary-soft)",
                  border: "1px solid var(--color-success-border)",
                }}
              >
                {getInitials(session.user.fullName)}
              </div>
              {!compactMode && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">
                    {session.user.fullName}
                  </p>
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                    style={{
                      backgroundColor: "var(--color-success-bg)",
                      color: "var(--color-success-text)",
                    }}
                  >
                    {STRINGS.roles[session.user.role]}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              aria-label={compactMode ? STRINGS.auth.signOutButton : undefined}
              title={compactMode ? STRINGS.auth.signOutButton : undefined}
              className="eco-btn-secondary mt-2.5 flex w-full items-center justify-center gap-2 px-3 py-1.5 text-xs"
            >
              <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" />
                <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" />
              </svg>
              {!compactMode && (
                <span>
                  {isSigningOut
                    ? STRINGS.auth.signingOutButton
                    : STRINGS.auth.signOutButton}
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="flex min-h-screen"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      {/* Desktop vertical sidebar */}
      <aside
        className={`eco-sidebar hidden shrink-0 border-r transition-all duration-200 lg:block ${
          isCollapsed ? "w-20" : "w-[264px]"
        }`}
        style={{
          backgroundColor: "var(--color-sidebar)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="sticky top-0 h-screen">
          {sidebarContent(isCollapsed)}
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label={STRINGS.shell.closeMenu}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-[1px]"
          />
          <aside
            className="eco-sidebar relative z-10 h-full w-72 max-w-[85vw] border-r"
            style={{
              backgroundColor: "var(--color-sidebar)",
              borderColor: "var(--color-border)",
            }}
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main area with top navigation bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md print:hidden"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.92)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={STRINGS.shell.openMenu}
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

              <form
                onSubmit={handleSearchSubmit}
                className="relative hidden max-w-sm flex-1 sm:block"
              >
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--color-text-subtle)" }}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  id="topbar-search"
                  name="search"
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  aria-label={STRINGS.shell.searchPlaceholder}
                  placeholder={STRINGS.shell.searchPlaceholder}
                  className="eco-input w-full py-2 pl-9 pr-3 text-xs"
                />
              </form>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/notifications"
                title={STRINGS.shell.notificationsTooltip}
                aria-label={STRINGS.shell.notificationsTooltip}
                className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--color-surface-elevated)]"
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
              </Link>

              {session && (
                <div className="relative" ref={accountMenuRef}>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((open) => !open)}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--color-surface-elevated)]"
                    style={{
                      borderColor: "var(--color-border)",
                      backgroundColor: "var(--color-surface)",
                    }}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundColor: "var(--color-primary-tint)",
                        color: "var(--color-primary-soft)",
                      }}
                    >
                      {getInitials(session.user.fullName)}
                    </span>
                    <span className="hidden sm:block">
                      <span className="block text-xs font-semibold leading-tight">
                        {session.user.fullName}
                      </span>
                      <span
                        className="block text-[11px] leading-tight"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        {STRINGS.roles[session.user.role]}
                      </span>
                    </span>
                    <svg className="h-3.5 w-3.5" style={{ color: "var(--color-text-muted)" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>

                  {accountMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-xl border p-2 shadow-xl"
                      style={{
                        backgroundColor: "var(--color-surface-elevated)",
                        borderColor: "var(--color-border-strong)",
                      }}
                    >
                      <div
                        className="border-b px-3 py-2"
                        style={{ borderColor: "var(--color-border)" }}
                      >
                        <p className="text-xs font-semibold">
                          {session.user.fullName}
                        </p>
                        <p
                          className="truncate text-[11px]"
                          style={{ color: "var(--color-text-muted)" }}
                        >
                          {session.user.email}
                        </p>
                      </div>
                      <div className="mt-1 space-y-1">
                        <Link
                          href="/notifications"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="block rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--color-surface-hover)]"
                        >
                          Notifications
                        </Link>
                        {session.user.role === "admin" && (
                          <Link
                            href="/settings"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="block rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--color-surface-hover)]"
                          >
                            Company Settings
                          </Link>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => void handleSignOut()}
                          disabled={isSigningOut}
                          className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--color-danger-bg)]"
                          style={{ color: "var(--color-danger-text)" }}
                        >
                          {isSigningOut
                            ? STRINGS.auth.signingOutButton
                            : STRINGS.auth.signOutButton}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
