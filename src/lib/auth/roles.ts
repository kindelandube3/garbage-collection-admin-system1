export type UserRole =
  | "admin"
  | "finance"
  | "operations"
  | "supervisor"
  | "support"
  | "fleet_manager";

export type NavGroupKey =
  | "overview"
  | "operations"
  | "fleet"
  | "customers"
  | "waste"
  | "finance"
  | "insights"
  | "communication"
  | "configuration";

export type NavLabelKey =
  | "dashboard"
  | "tracking"
  | "schedules"
  | "requests"
  | "areas"
  | "fleet"
  | "drivers"
  | "customers"
  | "complaints"
  | "disposal"
  | "bills"
  | "plans"
  | "finance"
  | "analytics"
  | "notifications"
  | "messages"
  | "whatsappInbox"
  | "settings"
  | "admin";

export interface RoleNavItem {
  href: string;
  labelKey: NavLabelKey;
  group: NavGroupKey;
  allowedRoles: readonly UserRole[];
}

const ALL_ROLES: readonly UserRole[] = [
  "admin",
  "finance",
  "operations",
  "supervisor",
  "support",
  "fleet_manager",
];

export const ROLE_NAV_ITEMS: readonly RoleNavItem[] = [
  {
    href: "/dashboard",
    labelKey: "dashboard",
    group: "overview",
    allowedRoles: ALL_ROLES,
  },
  {
    href: "/tracking",
    labelKey: "tracking",
    group: "operations",
    allowedRoles: ["admin", "operations", "supervisor", "fleet_manager"],
  },
  {
    href: "/schedules",
    labelKey: "schedules",
    group: "operations",
    allowedRoles: ["admin", "operations", "supervisor", "fleet_manager"],
  },
  {
    href: "/requests",
    labelKey: "requests",
    group: "operations",
    allowedRoles: ["admin", "operations", "supervisor", "support"],
  },
  {
    href: "/areas",
    labelKey: "areas",
    group: "operations",
    allowedRoles: ["admin", "operations", "supervisor"],
  },
  {
    href: "/fleet",
    labelKey: "fleet",
    group: "fleet",
    allowedRoles: ["admin", "fleet_manager", "operations", "supervisor"],
  },
  {
    href: "/drivers",
    labelKey: "drivers",
    group: "fleet",
    allowedRoles: ["admin", "fleet_manager", "operations", "supervisor"],
  },
  {
    href: "/customers",
    labelKey: "customers",
    group: "customers",
    allowedRoles: ["admin", "finance", "operations", "supervisor", "support"],
  },
  {
    href: "/complaints",
    labelKey: "complaints",
    group: "customers",
    allowedRoles: ["admin", "support", "operations", "supervisor"],
  },
  {
    href: "/disposal",
    labelKey: "disposal",
    group: "waste",
    allowedRoles: ["admin", "operations", "supervisor", "fleet_manager"],
  },
  {
    href: "/bills",
    labelKey: "bills",
    group: "finance",
    allowedRoles: ["admin", "finance"],
  },
  {
    href: "/plans",
    labelKey: "plans",
    group: "finance",
    allowedRoles: ["admin", "finance"],
  },
  {
    href: "/finance",
    labelKey: "finance",
    group: "finance",
    allowedRoles: ["admin", "finance"],
  },
  {
    href: "/analytics",
    labelKey: "analytics",
    group: "insights",
    allowedRoles: ["admin", "finance", "operations", "supervisor", "fleet_manager"],
  },
  {
    href: "/notifications",
    labelKey: "notifications",
    group: "communication",
    allowedRoles: ALL_ROLES,
  },
  {
    href: "/messages",
    labelKey: "messages",
    group: "communication",
    allowedRoles: ["admin", "finance", "operations", "support", "supervisor"],
  },
  {
    href: "/whatsapp-inbox",
    labelKey: "whatsappInbox",
    group: "communication",
    allowedRoles: ["admin", "finance", "operations", "support", "supervisor"],
  },
  {
    href: "/settings",
    labelKey: "settings",
    group: "configuration",
    allowedRoles: ["admin"],
  },
  {
    href: "/admin",
    labelKey: "admin",
    group: "configuration",
    allowedRoles: ["admin"],
  },
] as const;

export function getNavItemsForRole(role: UserRole): RoleNavItem[] {
  return ROLE_NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

export function canRoleAccessPath(role: UserRole, pathname: string): boolean {
  if (pathname === "/operations" || pathname.startsWith("/operations/")) {
    return ["admin", "operations", "supervisor", "fleet_manager"].includes(role);
  }
  const matched = ROLE_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  if (!matched) {
    return true;
  }
  return matched.allowedRoles.includes(role);
}
