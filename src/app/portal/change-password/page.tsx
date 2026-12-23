"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField } from "@/components/ui";

export default function PortalChangePasswordPage() {
  const router = useRouter();
  const [customerNumber, setCustomerNumber] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [mustChange, setMustChange] = useState<boolean>(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/portal/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          customer?: { customerNumber?: string; fullName?: string; mustChangePassword?: boolean };
        };
        if (json.customer) {
          setCustomerNumber(json.customer.customerNumber || "");
          setFullName(json.customer.fullName || "");
          setMustChange(Boolean(json.customer.mustChangePassword));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your temporary password.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/portal/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update password");
      setSuccess(json.message || "Password updated. Redirecting to your portal...");
      setTimeout(() => {
        router.push("/portal/account");
        router.refresh();
      }, 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/portal/auth/logout", { method: "POST" });
    router.push("/portal");
    router.refresh();
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ borderColor: "var(--glass-border-dark)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/portal/account">
            <BrandLogo variant="compact" tone="light" />
          </Link>
          <div className="flex items-center gap-3">
            {customerNumber && (
              <span className="font-mono-numeric hidden text-xs sm:inline" style={{ color: "var(--color-text-muted)" }}>
                {customerNumber}
              </span>
            )}
            <button type="button" onClick={() => void logout()} className="eco-btn-secondary px-3.5 py-2 text-xs">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <section className="eco-card eco-animate-enter p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>
            Account Security
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            {mustChange ? "Set your new password" : "Change password"}
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {mustChange
              ? `Welcome${fullName ? `, ${fullName.split(" ")[0]}` : ""}. Before accessing your portal, replace the temporary password issued by your administrator.`
              : "Choose a strong new password (at least 8 characters)."}
          </p>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} />
            </div>
          )}
          {success && (
            <div
              className="mt-4 rounded-xl border px-4 py-3 text-sm"
              style={{
                backgroundColor: "var(--color-success-bg)",
                borderColor: "var(--color-success-border)",
                color: "var(--color-success-text)",
              }}
            >
              {success}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <FormField
              id="currentPassword"
              label={mustChange ? "Temporary password" : "Current password"}
              required
            >
              <input
                id="currentPassword"
                type={showPasswords ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Enter your temporary or current password"
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>

            <FormField id="newPassword" label="New password (min 8 characters)" required>
              <input
                id="newPassword"
                type={showPasswords ? "text" : "password"}
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Create a strong password"
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>

            <FormField id="confirmPassword" label="Confirm new password" required>
              <input
                id="confirmPassword"
                type={showPasswords ? "text" : "password"}
                required
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>

            <label className="flex items-center gap-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
              <input
                type="checkbox"
                checked={showPasswords}
                onChange={(e) => setShowPasswords(e.target.checked)}
                className="h-4 w-4 accent-[#171D26]"
              />
              Show passwords
            </label>

            <div className="flex items-center gap-3 pt-2">
              <button type="submit" disabled={busy} className="eco-btn-primary flex-1 px-4 py-2.5 text-sm">
                {busy ? "Updating password..." : "Update password & continue"}
              </button>
              {!mustChange && (
                <Link href="/portal/account" className="eco-btn-secondary px-4 py-2.5 text-sm">
                  Cancel
                </Link>
              )}
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
