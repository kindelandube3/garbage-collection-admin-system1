import Image from "next/image";
import { RoleNavBar } from "@/components/RoleNavBar";
import { BRAND_CONFIG } from "@/lib/theme";

interface RolePageShellProps {
  title: string;
  description: string;
  allowedRolesLabel: string;
}

export function RolePageShell({
  title,
  description,
  allowedRolesLabel,
}: RolePageShellProps) {
  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="eco-card eco-on-dark eco-animate-enter relative overflow-hidden">
          <div className="relative min-h-[210px] p-6 sm:p-8">
            <Image
              src={BRAND_CONFIG.assets.heroTruckPhoto}
              alt="KINVCFLOW waste collection operations"
              fill
              priority
              sizes="(max-width: 1200px) 100vw, 1152px"
              className="object-cover object-right opacity-55"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(95deg, rgba(18,59,99,0.97) 0%, rgba(23,105,170,0.86) 52%, rgba(18,59,99,0.42) 100%)",
              }}
            />

            <div className="relative z-10 max-w-2xl">
              <span
                className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--color-success-bg)",
                  color: "var(--color-success-text)",
                  borderColor: "var(--color-success-border)",
                }}
              >
                {allowedRolesLabel}
              </span>
              <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {title}
              </h1>
              <p
                className="mt-2.5 text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--color-text-muted)" }}
              >
                {description}
              </p>
            </div>
          </div>
        </section>
      </main>
    </RoleNavBar>
  );
}
