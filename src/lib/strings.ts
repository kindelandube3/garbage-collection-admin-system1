import { BRAND_CONFIG } from "@/lib/theme";

export const STRINGS = {
  app: {
    defaultName: BRAND_CONFIG.name,
    adminTitle: BRAND_CONFIG.adminTitle,
    tagline: BRAND_CONFIG.tagline,
    subtitle:
      "Commercial waste-management operations platform for scheduling collections, managing fleets and crews, billing customers, tracking disposal, and delivering reliable urban sanitation.",
    goToLoginButton: "Staff Sign In",
    goToPortalButton: "Customer Portal",
    goToDashboardButton: "Open Workspace",
  },
  landing: {
    heroEyebrow: "Enterprise Waste Management Platform",
    heroHeadline: "Smarter Waste Management. Cleaner Communities.",
    heroDescription:
      "invcflow brings collection scheduling, fleet & driver dispatch, customer billing, disposal reconciliation, and resident service requests together in one unified operations platform.",
    pillarsTitle: "Built for Municipalities & Commercial Waste Operators",
    pillarsSubtitle:
      "Every department works from the same live operational and financial ledger.",
    pillars: [
      {
        title: "Collection Operations & Dispatch",
        description:
          "Build recurring area schedules, track live assignments from dispatch to completion, and handle special pickup requests without missed stops.",
      },
      {
        title: "Fleet, Drivers & Maintenance",
        description:
          "Monitor garbage truck availability, service schedules, fuel logs, driver assignments, and licence expiry alerts in real time.",
      },
      {
        title: "Customer Accounts & Billing",
        description:
          "Manage residential and commercial tariffs, generate monthly bills, record cash, mobile money, or bank payments, and issue printable statements.",
      },
      {
        title: "Disposal & Executive Analytics",
        description:
          "Reconcile collected tonnage against disposal facility drop-offs, track complaint resolution times, and export executive reports.",
      },
    ],
    footerNotice:
      "© 2026 invcflow Waste Operations Platform. All rights reserved.",
  },
  healthCard: {
    title: "Platform Status",
    description: "Real-time API connectivity check.",
    loading: "Checking service status...",
    errorPrefix: "Service check failed:",
    statusLabel: "API Status",
    environmentLabel: "Environment",
    timestampLabel: "Server Time",
    refreshButton: "Refresh",
  },
  auth: {
    loginTitle: "Staff Sign In",
    loginSubtitle:
      "Sign in with your invcflow work account to access your authorised operational workspaces.",
    loginVisualBadge: "invcflow Operations",
    loginVisualHeading: "Cleaner Cities. Smarter Collections.",
    loginVisualBody:
      "Coordinate collection routes, manage fleet availability, reconcile disposal weights, and oversee customer billing from one platform.",
    emailLabel: "Work Email",
    emailPlaceholder: "name@company.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    showPasswordLabel: "Show password",
    hidePasswordLabel: "Hide password",
    submitButton: "Sign In",
    submittingButton: "Signing in...",
    signOutButton: "Sign Out",
    signingOutButton: "Signing out...",
    loadingNav: "Loading workspace...",
    missingCredentials: "Please enter both your work email and password.",
    invalidCredentials: "Invalid email or password, or account is inactive.",
    unauthenticated: "Authentication required.",
    serverError: "Unexpected server error while signing in.",
    unauthorizedTitle: "Access Restricted",
    unauthorizedBody:
      "Your current staff role does not have permission to view that workspace.",
    backToDashboard: "Return to Dashboard",
    backToHome: "Back to Home",
  },
  shell: {
    searchPlaceholder: "Search customers, routes, or phone...",
    notificationsTooltip: "View notifications",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
    openMenu: "Open navigation menu",
    closeMenu: "Close navigation menu",
    environmentBanner: "Together for Cleaner Cities",
  },
  navGroups: {
    overview: "Overview",
    operations: "Collection Operations",
    fleet: "Fleet Management",
    customers: "Customer Management",
    waste: "Waste Management",
    finance: "Finance & Billing",
    insights: "Insights",
    communication: "Communication",
    configuration: "Configuration",
  },
  nav: {
    dashboard: "Dashboard",
    tracking: "Collection Tracking",
    schedules: "Collection Schedules",
    requests: "Collection Requests",
    areas: "Operating Areas",
    fleet: "Garbage Trucks",
    drivers: "Drivers & Crew",
    customers: "Customers",
    complaints: "Complaints & Feedback",
    disposal: "Waste Disposal",
    bills: "Bills & Payments",
    plans: "Plans & Tariffs",
    finance: "Financial Reports",
    analytics: "Analytics & Reports",
    notifications: "Notifications",
    messages: "WhatsApp Notices",
    whatsappInbox: "WhatsApp Inbox",
    settings: "Settings",
    admin: "Staff & Permissions",
  },
  roles: {
    admin: "Administrator",
    finance: "Finance",
    operations: "Operations",
    supervisor: "Supervisor",
    support: "Customer Support",
    fleet_manager: "Fleet Manager",
  },
  rolePages: {
    dashboard: { title: "Executive Dashboard", description: "" },
    finance: { title: "Financial Reports", description: "" },
    operations: { title: "Operations Hub", description: "" },
    admin: { title: "Staff & Permissions", description: "" },
  },
  brandPreview: {
    title: "invcflow Design System",
    subtitle: "Internal brand and component reference.",
    syntheticBadge: "Internal Reference",
  },
} as const;
