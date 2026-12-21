import { BRAND_CONFIG } from "@/lib/theme";

interface BrandLogoProps {
  variant?: "full" | "compact" | "icon";
  /**
   * "dark" = dark wordmark for light surfaces (default).
   * "light" = light wordmark for dark surfaces (Deep Azure sidebar / photo panels).
   */
  tone?: "dark" | "light";
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = "full",
  tone = "dark",
  showTagline = false,
  className = "",
}: BrandLogoProps) {
  const isDarkSurface = tone === "light";
  const boxFill = isDarkSurface ? "rgba(255, 255, 255, 0.1)" : "#123B63";
  const boxStroke = isDarkSurface
    ? "rgba(255, 255, 255, 0.28)"
    : "#1769AA";
  const primaryText = isDarkSurface ? "#FFFFFF" : "#123B63";
  const mutedText = isDarkSurface ? "#C9DEF2" : "#5A6F82";
  const accentText = isDarkSurface ? "#55A9E8" : "#1769AA";
  const markSize = variant === "compact" ? 34 : variant === "icon" ? 40 : 42;

  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Rounded tile */}
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="12"
          fill={boxFill}
          stroke={boxStroke}
          strokeWidth="1.6"
        />
        {/* Continuous circular flow orbit */}
        <circle
          cx="24"
          cy="24"
          r="16.5"
          stroke="#55A9E8"
          strokeOpacity="0.55"
          strokeWidth="1.3"
          strokeDasharray="3.2 5.2"
        />
        {/* Geometric K monogram */}
        <path
          d="M17.5 12.5v23"
          stroke="#FFFFFF"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M31.5 12.5 20.8 24l10.7 11.5"
          stroke="#55A9E8"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Orbit node */}
        <circle cx="35" cy="15.5" r="2" fill="#55A9E8" />
      </svg>

      {variant !== "icon" && (
        <span className="flex flex-col leading-none">
          <span
            className={
              variant === "compact"
                ? "text-base font-bold tracking-tight"
                : "text-xl font-bold tracking-tight"
            }
            style={{ color: primaryText, letterSpacing: "0.01em" }}
          >
            {BRAND_CONFIG.namePrefix}
            <span style={{ color: accentText }}>{BRAND_CONFIG.nameAccent}</span>
          </span>
          {showTagline && (
            <span
              className="mt-1 text-[10px] font-medium uppercase tracking-[0.12em]"
              style={{ color: mutedText }}
            >
              {BRAND_CONFIG.tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
