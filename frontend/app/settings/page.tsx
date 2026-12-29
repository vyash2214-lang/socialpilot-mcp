
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ToggleProps = {
  title: string;
  description: string;
  defaultEnabled?: boolean;
};

function Toggle({ title, description, defaultEnabled = false }: ToggleProps) {
  const [enabled, setEnabled] = useState(defaultEnabled);

  return (
    <div className="sp-settings-toggle flex items-center justify-between gap-5 border-b border-white/[0.07] py-5 last:border-0">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={title}
        onClick={() => setEnabled(!enabled)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          enabled ? "bg-[#FF641F]" : "bg-[#393939]"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            enabled ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();

  const [workspaceName, setWorkspaceName] = useState("SocialPilot");
  const [displayName, setDisplayName] = useState("Creator");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [language, setLanguage] = useState("English");
  const [saveMessage, setSaveMessage] = useState("");

  const saveSettings = () => {
    setSaveMessage(
      "Settings saved for this session. Permanent storage will be added with the backend."
    );

    window.setTimeout(() => setSaveMessage(""), 4000);
  };

  const sections = [
    ["01", "General"],
    ["02", "Workspace"],
    ["03", "Publishing"],
    ["04", "Notifications"],
    ["05", "Appearance"],
    ["06", "About"],
  ];

  return (
    <main className="sp-settings-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      <header className="sp-settings-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-5 py-4 lg:px-10">
          <button
            onClick={() => router.push("/")}
            aria-label="Back to dashboard"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-lg text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
          >
            ←
          </button>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#FF641F]">
              SOCIALPILOT
            </p>
            <h1 className="text-lg font-semibold">Settings</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-9 lg:px-10 lg:py-12">
        <section className="sp-settings-intro mb-10">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
            PREFERENCES / CONFIGURATION / CONTROL
          </p>

          <h2 className="text-4xl font-bold tracking-tight md:text-6xl">
            Your workspace.
            <br />
            <span className="text-[#FF641F]">Your rules.</span>
          </h2>

          <p className="mt-5 max-w-xl text-sm leading-7 text-gray-500">
            Configure your SocialPilot experience, manage your workspace
            preferences, and control how your publishing environment operates.
          </p>
        </section>

        <div className="grid gap-7 lg:grid-cols-[240px_1fr]">
          {/* Settings navigation */}
          <aside className="sp-settings-nav h-fit rounded-2xl border border-white/[0.08] bg-[#171717] p-3">
            <p className="px-4 pb-3 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">
              CONFIGURATION
            </p>

            {sections.map(([number, label]) => (
              <a
                key={number}
                href={`#${label.toLowerCase()}`}
                className="sp-settings-nav-link flex items-center gap-4 rounded-xl px-4 py-3 text-xs text-gray-400 transition hover:bg-[#222222] hover:text-[#FF8547]"
              >
                <span className="text-[10px] text-[#FF641F]">{number}</span>
                {label}
              </a>
            ))}
          </aside>

          <div className="space-y-7">
            {/* General */}
            <section
              id="general"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  01 / PERSONAL PREFERENCES
                </p>
                <h3 className="mt-2 text-xl font-bold">General settings</h3>
                <p className="mt-2 text-xs text-gray-500">
                  Basic information for your SocialPilot workspace.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-gray-400">
                    Display name
                  </span>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="sp-settings-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-sm outline-none focus:border-[#FF641F]/60"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-gray-400">
                    Language
                  </span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="sp-settings-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-sm outline-none focus:border-[#FF641F]/60"
                  >
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Tamil</option>
                  </select>
                </label>

                <label className="block md:col-span-2">
                  <span className="mb-2 block text-xs font-medium text-gray-400">
                    Timezone
                  </span>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="sp-settings-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-sm outline-none focus:border-[#FF641F]/60"
                  >
                    <option value="Asia/Kolkata">India Standard Time (IST)</option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">Eastern Time</option>
                    <option value="Europe/London">London</option>
                    <option value="Asia/Dubai">Dubai</option>
                    <option value="Asia/Singapore">Singapore</option>
                  </select>
                </label>
              </div>
            </section>

            {/* Workspace */}
            <section
              id="workspace"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  02 / WORKSPACE IDENTITY
                </p>
                <h3 className="mt-2 text-xl font-bold">Workspace</h3>
                <p className="mt-2 text-xs text-gray-500">
                  Manage the identity of your publishing workspace.
                </p>
              </div>

              <label className="block max-w-xl">
                <span className="mb-2 block text-xs font-medium text-gray-400">
                  Workspace name
                </span>
                <input
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="sp-settings-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-sm outline-none focus:border-[#FF641F]/60"
                />
              </label>

              <div className="sp-settings-inner mt-6 rounded-xl border border-white/[0.07] bg-[#101010] p-4">
                <p className="text-[10px] uppercase tracking-wider text-gray-600">
                  Workspace identifier
                </p>
                <p className="mt-2 text-sm font-medium">socialpilot-local</p>
                <p className="mt-2 text-[10px] text-gray-600">
                  Local development workspace.
                </p>
              </div>
            </section>

            {/* Publishing */}
            <section
              id="publishing"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  03 / CONTENT CONFIGURATION
                </p>
                <h3 className="mt-2 text-xl font-bold">
                  Publishing preferences
                </h3>
              </div>

              <Toggle
                title="Require confirmation before publishing"
                description="Ask for confirmation before a post is sent to a connected platform."
                defaultEnabled
              />

              <Toggle
                title="Enable post previews"
                description="Show a platform preview before publishing content."
                defaultEnabled
              />

              <Toggle
                title="Preserve draft content"
                description="Keep unfinished content available in your workspace."
                defaultEnabled
              />
            </section>

            {/* Notifications */}
            <section
              id="notifications"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  04 / ACTIVITY UPDATES
                </p>
                <h3 className="mt-2 text-xl font-bold">Notifications</h3>
              </div>

              <Toggle
                title="Publishing notifications"
                description="Receive updates when publishing actions complete or fail."
                defaultEnabled
              />

              <Toggle
                title="Scheduled post reminders"
                description="Get reminders about upcoming scheduled content."
                defaultEnabled
              />

              <Toggle
                title="Integration alerts"
                description="Get notified when a platform connection needs attention."
                defaultEnabled
              />
            </section>

            {/* Appearance */}
            <section
              id="appearance"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  05 / INTERFACE
                </p>
                <h3 className="mt-2 text-xl font-bold">Appearance</h3>
              </div>

              <div className="sp-settings-inner flex flex-col justify-between gap-5 rounded-xl border border-white/[0.07] bg-[#101010] p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold">Industrial dark</p>
                  <p className="mt-1 text-xs text-gray-500">
                    SocialPilot's signature black and orange interface.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-[#FF641F]/40 bg-[#101010] p-2">
                  <span className="h-7 w-7 rounded-lg bg-[#0B0B0B] ring-1 ring-white/10" />
                  <span className="h-7 w-7 rounded-lg bg-[#171717] ring-1 ring-white/10" />
                  <span className="h-7 w-7 rounded-lg bg-[#FF641F]" />
                  <span className="h-7 w-7 rounded-lg bg-[#F2F0ED]" />
                  <span className="ml-2 text-[10px] font-semibold text-[#FF8547]">
                    ACTIVE
                  </span>
                </div>
              </div>
            </section>

            {/* About */}
            <section
              id="about"
              className="sp-settings-panel scroll-mt-28 rounded-2xl border border-white/[0.08] bg-[#171717] p-6 md:p-8"
            >
              <div className="mb-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  06 / APPLICATION INFORMATION
                </p>
                <h3 className="mt-2 text-xl font-bold">About SocialPilot</h3>
              </div>

              <div className="sp-settings-info-row flex items-center justify-between border-b border-white/[0.07] py-4">
                <span className="text-xs text-gray-500">Application</span>
                <span className="text-xs font-semibold">SocialPilot</span>
              </div>

              <div className="sp-settings-info-row flex items-center justify-between border-b border-white/[0.07] py-4">
                <span className="text-xs text-gray-500">Version</span>
                <span className="text-xs font-semibold">
                  0.1.0 · Development
                </span>
              </div>

              <div className="sp-settings-info-row flex items-center justify-between py-4">
                <span className="text-xs text-gray-500">Environment</span>
                <span className="rounded-lg bg-[#FF641F]/10 px-3 py-2 text-[10px] font-semibold text-[#FF8547]">
                  LOCAL
                </span>
              </div>
            </section>

            {/* Save */}
            <div className="sp-settings-save flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#171717] p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold">Save your preferences</p>
                <p className="mt-1 text-xs text-gray-500">
                  Changes currently remain in browser state only.
                </p>

                {saveMessage && (
                  <p role="status" className="mt-3 text-xs text-[#FF8547]">
                    {saveMessage}
                  </p>
                )}
              </div>

              <button
                onClick={saveSettings}
                className="rounded-xl bg-[#FF641F] px-6 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
              >
                Save settings →
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
