"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "./components/ThemeToggle";

type DashboardSummary = {
  success: boolean;
  platforms: {
    facebook: {
      connected: boolean;
      name?: string;
    };
    instagram: {
      connected: boolean;
      name?: string;
      username?: string;
      followers?: number;
      media_count?: number;
    };
    linkedin: {
      connected: boolean;
      name?: string;
    };
  };
  metrics: {
    connected_platforms: number;
    instagram_media_count: number | null;
    instagram_followers: number | null;
    facebook_total_posts: number | null;
    linkedin_total_posts: number | null;
    engagement: number | null;
    reach: number | null;
  };
};

export default function HomeClient() {
  const router = useRouter();

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const response = await fetch(
          "/api/dashboard/summary",
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error("Dashboard request failed");
        }

        const data: DashboardSummary = await response.json();

        if (!data.success) {
          throw new Error("Dashboard data unavailable");
        }

        if (active) {
          setDashboard(data);
          setDashboardError(false);
        }
      } catch {
        if (active) {
          setDashboardError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const formatMetric = (value: number | null | undefined) => {
    if (value === null || value === undefined) return "â€”";
    return value.toLocaleString("en-IN");
  };

  const stats = [
    {
      label: "Connected platforms",
      value: dashboard
        ? formatMetric(dashboard.metrics.connected_platforms)
        : "â€”",
      description: "Active social accounts",
      icon: "â†—",
    },
    {
      label: "Instagram media",
      value: dashboard
        ? formatMetric(dashboard.metrics.instagram_media_count)
        : "â€”",
      description: "Published media",
      icon: "â–¤",
    },
    {
      label: "Instagram followers",
      value: dashboard
        ? formatMetric(dashboard.metrics.instagram_followers)
        : "â€”",
      description: "Current followers",
      icon: "â—‰",
    },
  ];

  const platforms = [
    {
      name: "Facebook",
      account: dashboard?.platforms.facebook.name,
      connected: dashboard?.platforms.facebook.connected ?? false,
      initials: "f",
      color: "#1877F2",
    },
    {
      name: "Instagram",
      account: dashboard?.platforms.instagram.username
        ? `@${dashboard.platforms.instagram.username}`
        : dashboard?.platforms.instagram.name,
      connected: dashboard?.platforms.instagram.connected ?? false,
      initials: "ig",
      color: "#E66B42",
    },
    {
      name: "LinkedIn",
      account: dashboard?.platforms.linkedin.name,
      connected: dashboard?.platforms.linkedin.connected ?? false,
      initials: "in",
      color: "#0A66C2",
    },
  ];

  const quickActions = [
    {
      title: "Publishing Studio",
      description: "Create and publish content.",
      icon: "âœ³",
      path: "/studio",
    },
    {
      title: "AI Assistant",
      description: "Generate ideas and manage tasks.",
      icon: "âœ§",
      path: "/assistant",
    },
    {
      title: "Published Posts",
      description: "View and manage your content.",
      icon: "â–¤",
      path: "/published",
    },
    {
      title: "Integrations",
      description: "Manage connected accounts.",
      icon: "â†—",
      path: "/integrations",
    },
  ];

  return (
    <main className="sp-dashboard min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-white/[0.08] bg-[#0B0B0B]/95 px-5 backdrop-blur-xl md:px-9">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#FF641F]">
            SOCIALPILOT
          </p>
          <h1 className="mt-1 text-lg font-semibold">Dashboard</h1>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <button
            onClick={() => router.push("/integrations")}
            className="hidden rounded-lg border border-white/10 px-4 py-2.5 text-xs font-semibold text-neutral-300 transition hover:border-[#FF641F]/50 hover:text-white sm:block"
          >
            Integrations
          </button>

          <button
            onClick={() => router.push("/studio")}
            className="rounded-lg bg-[#FF641F] px-4 py-2.5 text-xs font-bold text-black transition hover:bg-[#FF8547]"
          >
            + Create post
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1450px] px-5 py-8 md:px-9 md:py-10">
        <section className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#FF641F]">
              WORKSPACE OVERVIEW
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">
              Welcome back.
            </h2>

            <p className="mt-2 text-sm text-neutral-500">
              Everything you need to manage your social presence.
            </p>
          </div>

          <button
            onClick={() => router.push("/assistant")}
            className="flex w-fit items-center gap-3 rounded-xl border border-[#FF641F]/25 bg-[#FF641F]/[0.06] px-5 py-3 text-xs font-semibold text-[#FF8547] transition hover:bg-[#FF641F]/[0.12]"
          >
            <span className="text-lg">âœ§</span>
            Ask AI Assistant
            <span>â†—</span>
          </button>
        </section>

        {dashboardError && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4 text-xs text-red-400">
            Unable to load live dashboard data. Check that your backend is
            running.
          </div>
        )}

        <section className="mb-9">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Overview</h3>
              <p className="mt-1 text-[11px] text-neutral-500">
                Live account information
              </p>
            </div>

            <span className="flex items-center gap-2 text-[10px] text-neutral-500">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF641F]" />
              {loading ? "Loading..." : "Account data"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {stats.map((stat) => (
              <article
                key={stat.label}
                className="sp-dashboard-stat rounded-xl border border-white/[0.08] bg-[#171717] p-5 transition hover:border-[#FF641F]/30"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs text-neutral-400">{stat.label}</p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF641F]/10 text-[#FF8547]">
                    {stat.icon}
                  </span>
                </div>

                <p className="mt-5 text-3xl font-bold tracking-tight">
                  {stat.value}
                </p>

                <p className="mt-2 text-[10px] text-neutral-500">
                  {stat.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section className="sp-dashboard-panel rounded-xl border border-white/[0.08] bg-[#171717] p-5 md:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">
                  Connected platforms
                </h3>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Your social accounts
                </p>
              </div>

              <button
                onClick={() => router.push("/integrations")}
                className="text-[11px] font-semibold text-[#FF8547] hover:text-[#FF641F]"
              >
                Manage â†’
              </button>
            </div>

            <div className="space-y-3">
              {platforms.map((platform) => (
                <div
                  key={platform.name}
                  className="sp-dashboard-platform flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#1D1D1D] p-4"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: platform.color }}
                  >
                    {platform.initials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{platform.name}</p>
                    <p className="mt-1 truncate text-[10px] text-neutral-500">
                      {loading
                        ? "Checking account..."
                        : platform.account || "Account unavailable"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        loading
                          ? "bg-neutral-600"
                          : platform.connected
                            ? "bg-green-400"
                            : "bg-red-400"
                      }`}
                    />
                    <span className="text-[10px] text-neutral-400">
                      {loading
                        ? "Checking"
                        : platform.connected
                          ? "Connected"
                          : "Disconnected"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="sp-dashboard-panel rounded-xl border border-white/[0.08] bg-[#171717] p-5 md:p-6">
            <div className="mb-5">
              <h3 className="text-sm font-semibold">Quick actions</h3>
              <p className="mt-1 text-[11px] text-neutral-500">
                Jump straight into your workspace.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => (
                <button
                  key={action.title}
                  onClick={() => router.push(action.path)}
                  className="sp-dashboard-action group flex min-h-[112px] flex-col items-start justify-between rounded-xl border border-white/[0.07] bg-[#1D1D1D] p-4 text-left transition hover:border-[#FF641F]/40 hover:bg-[#222222]"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xl text-[#FF8547]">
                      {action.icon}
                    </span>
                    <span className="text-xs text-neutral-600 transition group-hover:text-[#FF8547]">
                      â†—
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold">{action.title}</p>
                    <p className="mt-1 text-[10px] text-neutral-500">
                      {action.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        <footer className="mt-9 border-t border-white/[0.07] pt-5 text-[10px] text-neutral-600">
          Â© 2026 SocialPilot
        </footer>
      </div>
    </main>
  );
}

