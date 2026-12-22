import { BRAND_CONFIG } from "@/lib/theme";

interface BrandLogoProps {
  variant?: "full" | "compact" | "icon";
  /**
   * "dark" = dark wordmark for light surfaces (default).
   * "light" = light wordmark for dark surfaces (Deep Ocean sidebar / photo panels).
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
  const boxFill = isDarkSurface ? "rgba(255, 255, 255, 0.1)" : "#123B50";
  const boxStroke = isDarkSurface ? "rgba(255, 255, 255, 0.28)" : "#087E8B";
  const primaryText = isDarkSurface ? "#FFFFFF" : "#123B50";
  const mutedText = isDarkSurface ? "#CFE7EA" : "#4F6068";
  const accentText = isDarkSurface ? "#42B7C5" : "#087E8B";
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
        {/* Collection-cycle orbit: two flowing arcs */}
        <path
          d="M34.6 13.4A15 15 0 0 1 13.4 34.6"
          stroke="#42B7C5"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M13.4 13.4A15 15 0 0 1 34.6 13.4"
          stroke="#D9EEF0"
          strokeOpacity="0.8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Integrated leaf: growth + flow */}
        <path
          d="M24 11C31.5 17.5 31.5 26.5 24 35C16.5 26.5 16.5 17.5 24 11Z"
          fill="#42B7C5"
        />
        <path
          d="M24 14.5C24 21 24 27 24 32"
          stroke="#FFFFFF"
          strokeOpacity="0.9"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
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
