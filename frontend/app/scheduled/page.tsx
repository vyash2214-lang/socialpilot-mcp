"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Platform = "Facebook" | "Instagram" | "LinkedIn";

type ScheduledPost = {
  id: number;
  title: string;
  content: string;
  platform: Platform;
  date: string;
  time: string;
  status: "Scheduled" | "Publishing" | "Failed";
};

const initialPosts: ScheduledPost[] = [
  {
    id: 1,
    title: "Introducing SocialPilot",
    content:
      "A smarter way to manage your social media presence. Discover what's coming next.",
    platform: "Facebook",
    date: "2026-12-24",
    time: "10:00",
    status: "Scheduled",
  },
  {
    id: 2,
    title: "Developer journey update",
    content:
      "Sharing my latest development progress, lessons learned, and upcoming goals.",
    platform: "LinkedIn",
    date: "2026-12-26",
    time: "12:30",
    status: "Scheduled",
  },
  {
    id: 3,
    title: "Behind the scenes",
    content:
      "A closer look at the process behind building a new social media platform.",
    platform: "Instagram",
    date: "2026-12-28",
    time: "18:00",
    status: "Publishing",
  },
  {
    id: 4,
    title: "Weekly tech insights",
    content:
      "A collection of interesting ideas and discoveries from this week.",
    platform: "LinkedIn",
    date: "2026-12-30",
    time: "09:00",
    status: "Failed",
  },
  {
    id: 5,
    title: "Product announcement",
    content:
      "Something exciting is on the way. Stay tuned for the next update.",
    platform: "Facebook",
    date: "2027-01-02",
    time: "11:00",
    status: "Scheduled",
  },
];

const platformStyles: Record<Platform, string> = {
  Facebook: "bg-blue-400/10 text-blue-400 border-blue-400/20",
  Instagram: "bg-pink-400/10 text-pink-400 border-pink-400/20",
  LinkedIn: "bg-sky-400/10 text-sky-400 border-sky-400/20",
};

const statusStyles = {
  Scheduled: "bg-[#FF641F]/10 text-[#FF8547]",
  Publishing: "bg-blue-400/10 text-blue-400",
  Failed: "bg-red-400/10 text-red-400",
};

export default function ScheduledPosts() {
  const router = useRouter();

  const [posts, setPosts] = useState(initialPosts);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedPost, setSelectedPost] = useState<ScheduledPost | null>(null);

  const filteredPosts = useMemo(() => {
    return posts
      .filter((post) => post.status !== "Failed")
      .filter((post) => filter === "All" || post.platform === filter)
      .filter((post) =>
        `${post.title} ${post.content}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
      .sort(
        (a, b) =>
          new Date(`${a.date}T${a.time}`).getTime() -
          new Date(`${b.date}T${b.time}`).getTime()
      );
  }, [posts, filter, search]);

  const cancelPost = (id: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this scheduled post?"
    );

    if (!confirmed) return;

    setPosts((current) => current.filter((post) => post.id !== id));
    setSelectedPost(null);
  };

  const failedPosts = posts.filter((post) => post.status === "Failed");

  const formatDate = (date: string) =>
    new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <main className="sp-scheduled-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-4 lg:px-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-lg text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
              aria-label="Back to dashboard"
            >
              ←
            </button>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#FF641F]">
                SOCIALPILOT
              </p>
              <h1 className="text-lg font-semibold">Scheduled Posts</h1>
            </div>
          </div>

          <button
            onClick={() => router.push("/studio")}
            className="rounded-xl bg-[#FF641F] px-4 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
          >
            + Create post
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10 lg:py-10">
        <div className="mb-9">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
            PUBLISHING / QUEUE / MANAGEMENT
          </p>

          <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
            What's coming
            <br />
            <span className="text-[#FF641F]">up next?</span>
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-6 text-gray-500">
            Manage your publishing queue, review upcoming content, and keep
            your social media workflow organised.
          </p>
        </div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sp-scheduled-stat rounded-2xl border border-white/[0.08] bg-[#171717] p-5">
            <p className="text-xs text-gray-500">Upcoming posts</p>
            <p className="mt-3 text-3xl font-bold">{filteredPosts.length}</p>
            <p className="mt-2 text-[10px] text-gray-600">
              Based on current filters
            </p>
          </div>

          <div className="sp-scheduled-stat rounded-2xl border border-white/[0.08] bg-[#171717] p-5">
            <p className="text-xs text-gray-500">Publishing</p>
            <p className="mt-3 text-3xl font-bold text-blue-400">
              {posts.filter((post) => post.status === "Publishing").length}
            </p>
            <p className="mt-2 text-[10px] text-gray-600">
              Sample publishing status
            </p>
          </div>

          <div className="sp-scheduled-stat rounded-2xl border border-white/[0.08] bg-[#171717] p-5">
            <p className="text-xs text-gray-500">Failed posts</p>
            <p className="mt-3 text-3xl font-bold text-red-400">
              {failedPosts.length}
            </p>
            <p className="mt-2 text-[10px] text-gray-600">
              Require attention
            </p>
          </div>
        </div>

        <section className="sp-scheduled-queue overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717]">
          <div className="flex flex-col justify-between gap-5 border-b border-white/[0.08] p-5 md:flex-row md:items-center md:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Publishing queue
              </p>
              <h3 className="mt-2 text-xl font-bold">Upcoming content</h3>
            </div>

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search scheduled posts..."
              className="sp-scheduled-search w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-xs text-white outline-none transition placeholder:text-gray-600 focus:border-[#FF641F]/60 md:max-w-[260px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] px-5 py-4 md:px-6">
            {["All", "Facebook", "Instagram", "LinkedIn"].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`rounded-lg px-3 py-2 text-[11px] font-medium transition ${
                  filter === item
                    ? "bg-[#FF641F] text-black"
                    : "border border-white/10 text-gray-500 hover:text-white"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="sp-scheduled-list divide-y divide-white/[0.06]">
            {filteredPosts.length > 0 ? (
              filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className="sp-scheduled-row flex flex-col gap-4 p-5 transition md:flex-row md:items-center md:px-6"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="sp-scheduled-date flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-[#111111]">
                      <span className="text-[9px] uppercase text-gray-600">
                        {new Date(`${post.date}T12:00:00`).toLocaleDateString(
                          "en-US",
                          { month: "short" }
                        )}
                      </span>
                      <span className="text-lg font-bold">
                        {new Date(`${post.date}T12:00:00`).getDate()}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-semibold">
                        {post.title}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">
                        {post.content}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-1 text-[9px] font-semibold ${platformStyles[post.platform]}`}
                        >
                          {post.platform}
                        </span>
                        <span className="text-[10px] text-gray-600">
                          {formatDate(post.date)} · {post.time}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 md:justify-end">
                    <span
                      className={`rounded-lg px-3 py-2 text-[10px] font-semibold ${statusStyles[post.status]}`}
                    >
                      {post.status}
                    </span>

                    <button
                      onClick={() => setSelectedPost(post)}
                      className="rounded-lg border border-white/10 px-3 py-2 text-[10px] font-medium text-gray-400 transition hover:border-[#FF641F]/50 hover:text-[#FF8547]"
                    >
                      Details
                    </button>

                    <button
                      onClick={() => cancelPost(post.id)}
                      className="rounded-lg border border-red-500/20 px-3 py-2 text-[10px] font-medium text-red-400 transition hover:bg-red-500/10"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-5 py-16 text-center">
                <p className="text-sm font-semibold text-gray-400">
                  No scheduled posts found
                </p>
                <p className="mt-2 text-xs text-gray-600">
                  Try another filter or create a new post.
                </p>
              </div>
            )}
          </div>
        </section>

        {failedPosts.length > 0 && (
          <section className="sp-scheduled-failed mt-6 rounded-2xl border border-red-500/20 bg-[#171717] p-5 md:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10 text-red-400">
                !
              </span>
              <div>
                <h3 className="text-sm font-semibold">Needs attention</h3>
                <p className="mt-1 text-xs text-gray-600">
                  Posts marked as failed in this sample workspace.
                </p>
              </div>
            </div>

            {failedPosts.map((post) => (
              <div
                key={post.id}
                className="sp-scheduled-failed-row flex flex-col justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101010] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium">{post.title}</p>
                  <p className="mt-1 text-xs text-gray-600">
                    {post.platform} · {formatDate(post.date)}
                  </p>
                </div>

                <button
                  onClick={() => router.push("/studio")}
                  className="text-left text-xs font-semibold text-[#FF8547] hover:text-[#FF641F]"
                >
                  Open publishing studio →
                </button>
              </div>
            ))}
          </section>
        )}

        <div className="sp-scheduled-notice mt-6 rounded-2xl border border-[#FF641F]/15 bg-[#FF641F]/[0.04] p-5">
          <p className="text-xs font-semibold text-[#FF8547]">
            Preview workspace
          </p>
          <p className="mt-2 text-xs leading-5 text-gray-500">
            This page currently uses sample data and temporary React state.
            Cancelling a post only removes it from this page. It does not
            cancel a real Facebook, Instagram, or LinkedIn scheduled post.
            Backend integration will be implemented separately.
          </p>
        </div>
      </div>

      {selectedPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm"
          onClick={() => setSelectedPost(null)}
        >
          <div
            className="sp-scheduled-modal w-full max-w-lg rounded-2xl border border-white/10 bg-[#171717] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                POST DETAILS
              </p>
              <button
                onClick={() => setSelectedPost(null)}
                className="text-xl text-gray-500 hover:text-white"
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <h3 className="text-xl font-bold">{selectedPost.title}</h3>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-400">
              {selectedPost.content}
            </p>

            <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Platform</span>
                <span>{selectedPost.platform}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Date</span>
                <span>{formatDate(selectedPost.date)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Time</span>
                <span>{selectedPost.time}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Status</span>
                <span className="text-[#FF8547]">{selectedPost.status}</span>
              </div>
            </div>

            <button
              onClick={() => setSelectedPost(null)}
              className="mt-7 w-full rounded-xl bg-[#FF641F] py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
            >
              Close details
            </button>
          </div>
        </div>
      )}
    </main>
  );
}