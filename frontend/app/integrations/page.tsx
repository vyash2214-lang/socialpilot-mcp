
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "";

type ConnectionStatus =
  | "checking"
  | "connected"
  | "attention"
  | "disconnected";

type PlatformState = {
  status: ConnectionStatus;
  account: string;
};

type PlatformStates = {
  Facebook: PlatformState;
  Instagram: PlatformState;
  LinkedIn: PlatformState;
};

const initialStates: PlatformStates = {
  Facebook: { status: "checking", account: "Checking..." },
  Instagram: { status: "checking", account: "Checking..." },
  LinkedIn: { status: "checking", account: "Checking..." },
};

const platforms = [
  {
    name: "Facebook" as const,
    initials: "f",
    accent: "#1877F2",
    description: "Publish and manage content on your Facebook Page.",
    features: "Text posts Â· Photos",
  },
  {
    name: "Instagram" as const,
    initials: "â—Ž",
    accent: "#E66B42",
    description: "Share photos, videos, Reels and Stories.",
    features: "Photos Â· Reels Â· Stories",
  },
  {
    name: "LinkedIn" as const,
    initials: "in",
    accent: "#0A66C2",
    description: "Publish professional updates and image posts.",
    features: "Text posts Â· Images",
  },
];

async function callMcpTool(name: string) {
  const response = await fetch(`${API_URL}/api/tools/call`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      arguments: {},
    }),
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(`Tool failed: ${name}`);
  }

  const text = result.content?.find(
    (item: { type: string; text?: string }) => item.type === "text"
  )?.text;

  if (text) {
    return JSON.parse(text);
  }

  return result.structured_content ?? {};
}

function statusLabel(status: ConnectionStatus) {
  switch (status) {
    case "connected":
      return "Connected";
    case "attention":
      return "Needs attention";
    case "disconnected":
      return "Not connected";
    default:
      return "Checking";
  }
}

function statusStyle(status: ConnectionStatus) {
  switch (status) {
    case "connected":
      return "border-green-500/20 bg-green-500/[0.07] text-green-400";
    case "attention":
      return "border-yellow-500/20 bg-yellow-500/[0.07] text-yellow-400";
    case "disconnected":
      return "border-red-500/20 bg-red-500/[0.07] text-red-400";
    default:
      return "border-white/10 bg-white/[0.04] text-gray-400";
  }
}

export default function IntegrationsPage() {
  const router = useRouter();

  const [states, setStates] = useState<PlatformStates>(initialStates);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState("");
  const [error, setError] = useState("");

  const refreshConnections = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const results = await Promise.allSettled([
        callMcpTool("postpilot_check_all_tokens"),
        callMcpTool("facebook_get_page_info"),
        callMcpTool("instagram_get_account_info"),
        callMcpTool("linkedin_get_profile"),
      ]);

      const health =
        results[0].status === "fulfilled" ? results[0].value : null;

      const facebook =
        results[1].status === "fulfilled" ? results[1].value : null;

      const instagram =
        results[2].status === "fulfilled" ? results[2].value : null;

      const linkedin =
        results[3].status === "fulfilled" ? results[3].value : null;

      const facebookHealth = health?.platforms?.facebook;
      const instagramHealth = health?.platforms?.instagram;

      const facebookConnected =
        facebookHealth?.overall_status === "healthy" &&
        facebookHealth?.page_token?.valid === true &&
        !!facebook?.id;

      const instagramConnected =
        instagramHealth?.overall_status === "healthy" &&
        instagramHealth?.token?.valid === true;

      const linkedinConnected =
        linkedin?.success === true && !!linkedin?.person_id;

      setStates({
        Facebook: {
          status: facebookConnected
            ? "connected"
            : facebook
              ? "attention"
              : "disconnected",
          account: facebook?.name || "Facebook Page",
        },
        Instagram: {
          status: instagramConnected
            ? "connected"
            : instagramHealth?.token?.configured
              ? "attention"
              : "disconnected",
          account:
            instagram?.username ||
            instagram?.name ||
            instagram?.account_name ||
            "Instagram account",
        },
        LinkedIn: {
          status: linkedinConnected ? "connected" : "attention",
          account: linkedin?.name || "Personal LinkedIn profile",
        },
      });

      if (results.every((result) => result.status === "rejected")) {
        setError(
          "Unable to reach the SocialPilot backend. Check that the backend is running."
        );
      }

      setLastChecked(new Date().toLocaleTimeString());
    } catch {
      setError(
        "Could not retrieve account information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshConnections();
  }, [refreshConnections]);

  const connectedCount = Object.values(states).filter(
    (platform) => platform.status === "connected"
  ).length;

  return (
    <main className="sp-integrations-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      {/* HEADER */}

      <header className="sp-integrations-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-5 py-4 lg:px-10">
          <button
            onClick={() => router.push("/")}
            aria-label="Back to dashboard"
            className="sp-integrations-back flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-lg text-gray-400 transition"
          >
            â†
          </button>

          <div>
            <p className="sp-integrations-eyebrow text-[10px] font-bold uppercase tracking-[0.25em]">
              SOCIALPILOT
            </p>
            <h1 className="text-lg font-semibold">Integrations</h1>
          </div>

          <button
            onClick={refreshConnections}
            disabled={loading}
            className="sp-integrations-refresh ml-auto rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-gray-300 transition disabled:opacity-40"
          >
            {loading ? "Checking..." : "â†» Refresh"}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-10 lg:py-11">
        {/* INTRODUCTION */}

        <section className="mb-9">
          <p className="sp-integrations-eyebrow text-[10px] font-bold uppercase tracking-[0.25em]">
            ACCOUNT SETTINGS
          </p>

          <div className="mt-3 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
                Your connected accounts
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-6 text-gray-500">
                View your platform connections and manage your accounts
                from one place.
              </p>
            </div>

            <div className="sp-integrations-summary flex items-center gap-4 rounded-xl border border-white/10 bg-[#171717] px-5 py-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-500">
                  Connected platforms
                </p>

                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {connectedCount}
                  <span className="text-gray-600"> / 3</span>
                </p>
              </div>

              <div className="sp-integrations-indicator h-10 w-10 rounded-full border-4" />
            </div>
          </div>

          {lastChecked && (
            <p className="mt-4 text-[10px] text-gray-600">
              Last checked at {lastChecked}
            </p>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4 text-xs text-red-400">
              {error}
            </div>
          )}
        </section>

        {/* AVAILABLE INTEGRATIONS */}

        <section>
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-bold">Available integrations</h3>

            <span className="text-[11px] text-gray-500">
              3 platforms
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {platforms.map((platform) => {
              const connection = states[platform.name];

              return (
                <article
                  key={platform.name}
                  className="sp-integration-card overflow-hidden rounded-2xl border border-white/[0.09] bg-[#171717] transition"
                >
                  <div className="sp-integration-top-highlight h-[2px] w-full" />
                  <div className="p-5 md:p-6">
                    <div className="flex items-center justify-between">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-xl text-xl font-bold text-white"
                        style={{ backgroundColor: platform.accent }}
                      >
                        {platform.initials}
                      </div>

                      <span
                        className={`sp-integration-status rounded-full border px-3 py-1.5 text-[10px] font-semibold ${statusStyle(connection.status)}`}
                      >
                        {statusLabel(connection.status)}
                      </span>
                    </div>

                    <h3 className="mt-5 text-xl font-bold">
                      {platform.name}
                    </h3>

                    <p className="mt-2 min-h-[44px] text-xs leading-6 text-gray-500">
                      {platform.description}
                    </p>

                    <div className="sp-integration-account mt-5 rounded-xl border border-white/[0.07] bg-[#101010] p-4">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-600">
                        Connected account
                      </p>

                      <p className="mt-2 truncate text-sm font-semibold text-gray-200">
                        {connection.account}
                      </p>

                      <p className="mt-2 text-[10px] text-gray-600">
                        {platform.features}
                      </p>
                    </div>

                    <button
                      onClick={() => router.push("/settings")}
                      className="sp-integration-manage mt-5 w-full rounded-xl border border-white/10 py-3 text-xs font-semibold text-gray-300 transition"
                    >
                      Manage connection â†’
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* PUBLISHING STUDIO CTA */}

        <section className="sp-integrations-cta mt-7 flex flex-col justify-between gap-5 rounded-2xl border p-5 md:flex-row md:items-center md:p-7">
          <div>
            <p className="sp-integrations-eyebrow text-[10px] font-bold uppercase tracking-[0.2em]">
              READY TO PUBLISH?
            </p>

            <h3 className="mt-2 text-xl font-bold">
              Create your next post.
            </h3>

            <p className="mt-2 text-xs text-gray-500">
              Prepare and publish content across your connected platforms.
            </p>
          </div>

          <button
            onClick={() => router.push("/studio")}
            className="sp-integrations-primary shrink-0 rounded-xl px-6 py-3 text-xs font-bold transition"
          >
            Open Publishing Studio â†’
          </button>
        </section>

        <p className="mt-7 text-center text-[10px] leading-5 text-gray-600">
          Connection status is checked against your SocialPilot backend.
          Available publishing features depend on each platform&apos;s permissions.
        </p>
      </div>
    </main>
  );
}

