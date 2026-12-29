
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getSocialPilotCurrentUser,
  logoutSocialPilotUser,
  type SocialPilotUser,
} from "../lib/socialpilot-api";

const navigation = [
  { icon: "▦", label: "Dashboard", path: "/" },
  { icon: "✳", label: "AI Assistant", path: "/assistant" },
  { icon: "↗", label: "Publishing Studio", path: "/studio" },
  { icon: "▦", label: "Content Calendar", path: "/calendar" },
  { icon: "◷", label: "Scheduled Posts", path: "/scheduled" },
  { icon: "▤", label: "Published Posts", path: "/published" },
  { icon: "▧", label: "Media Library", path: "/media" },
];

const management = [
  { icon: "◇", label: "Integrations", path: "/integrations" },
  { icon: "⚙", label: "Settings", path: "/settings" },
];

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [user, setUser] = useState<SocialPilotUser | null>(null);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const response = await getSocialPilotCurrentUser();

        if (active) {
          setUser(response);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, []);

  const initials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("")
    : "SP";

  const navigate = (path: string) => {
    router.push(path);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      await logoutSocialPilotUser();
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to sign out. Please try again."
      );

      setLoggingOut(false);
    }
  };

  const renderItem = (item: {
    icon: string;
    label: string;
    path: string;
  }) => {
    const active = pathname === item.path;

    return (
      <button
        key={item.label}
        onClick={() => navigate(item.path)}
        aria-current={active ? "page" : undefined}
        className={`sp-nav-item group flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] transition-all ${
          active
            ? "sp-nav-active font-semibold"
            : "sp-nav-inactive text-neutral-400 hover:bg-white/[0.04] hover:text-white"
        }`}
        style={
          active
            ? {
                backgroundColor: "var(--sidebar-active-bg)",
                color: "var(--sidebar-active-text)",
              }
            : undefined
        }
      >
        <span
          className="sp-nav-icon flex h-6 w-6 items-center justify-center text-base"
          style={{
            color: active
              ? "var(--sidebar-active-text)"
              : "var(--sidebar-icon)",
          }}
        >
          {item.icon}
        </span>

        <span className="sp-nav-label">{item.label}</span>

        {active && (
          <span
            className="sp-nav-indicator ml-auto h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--sidebar-active-text)" }}
          />
        )}
      </button>
    );
  };

  const renderProfile = () => (
    <div className="sp-owner-card flex min-w-0 items-center gap-3 rounded-lg bg-white/[0.035] p-3">
      <div className="sp-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#292929] text-sm font-bold text-[#FF8547]">
        {initials}
      </div>

      <div className="min-w-0 flex-1">
        <p className="sp-owner-name truncate text-xs font-semibold text-white">
          {user?.name || "Loading profile..."}
        </p>

        <p className="sp-muted truncate text-[10px] text-neutral-500">
          {user?.email || "Personal workspace"}
        </p>
      </div>
    </div>
  );

  const renderLogoutButton = () => (
    <>
      {logoutError && (
        <p className="mb-2 px-2 text-xs text-red-400">
          {logoutError}
        </p>
      )}

      <button
        onClick={handleLogout}
        disabled={loggingOut}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] font-medium text-red-400 transition hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="flex h-6 w-6 items-center justify-center text-base">
          ↪
        </span>

        {loggingOut ? "Signing out..." : "Sign out"}
      </button>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="sp-sidebar fixed left-0 top-0 z-40 hidden h-screen w-[250px] flex-col border-r border-white/[0.08] bg-[#111111] md:flex">
        <div className="sp-sidebar-brand flex h-[82px] items-center gap-3 border-b border-white/[0.08] px-7">
          <div className="sp-logo flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF641F] text-xl font-black text-black">
            S
          </div>

          <div>
            <h1 className="sp-brand-name text-lg font-bold tracking-tight text-[#F2F0ED]">
              Social<span className="sp-brand-accent text-[#FF641F]">Pilot</span>
            </h1>

            <p className="sp-muted text-[10px] uppercase tracking-[2px] text-neutral-500">
              Social management
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-7">
          <p className="sp-section-label mb-3 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-neutral-600">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map(renderItem)}
          </nav>

          <p className="sp-section-label mb-3 mt-9 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-neutral-600">
            Management
          </p>

          <nav className="space-y-1">
            {management.map(renderItem)}
          </nav>
        </div>

        <div className="sp-sidebar-footer border-t border-white/[0.08] p-5">
          {renderProfile()}
          <div className="mt-3">{renderLogoutButton()}</div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sp-mobile-header sticky top-0 z-50 flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#111111] px-5 md:hidden">
        <div className="flex items-center gap-3">
          <div className="sp-logo flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF641F] text-xl font-black text-black">
            S
          </div>

          <h1 className="sp-brand-name text-lg font-bold text-[#F2F0ED]">
            Social<span className="sp-brand-accent text-[#FF641F]">Pilot</span>
          </h1>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          className="sp-mobile-menu flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-xl text-white hover:bg-white/5"
        >
          {mobileOpen ? "✕" : "☰"}
        </button>
      </header>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <button
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 h-full w-full bg-black/70"
          />

          <aside className="sp-mobile-sidebar absolute left-0 top-0 flex h-full w-[280px] max-w-[85vw] flex-col border-r border-white/10 bg-[#111111] shadow-2xl">
            <div className="sp-sidebar-brand flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
              <span className="sp-brand-name text-sm font-semibold text-white">
                Navigation
              </span>

              <button
                onClick={() => setMobileOpen(false)}
                className="sp-muted text-xl text-neutral-400 hover:text-white"
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-6">
              <p className="sp-section-label mb-3 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-neutral-600">
                Workspace
              </p>

              <nav className="space-y-1">
                {navigation.map(renderItem)}
              </nav>

              <p className="sp-section-label mb-3 mt-9 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-neutral-600">
                Management
              </p>

              <nav className="space-y-1">
                {management.map(renderItem)}
              </nav>
            </div>

            <div className="sp-sidebar-footer border-t border-white/[0.08] p-5">
              {renderProfile()}
              <div className="mt-3">{renderLogoutButton()}</div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
