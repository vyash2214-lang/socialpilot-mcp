
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { callSocialPilotTool } from "../lib/socialpilot-api";

type Platform = "Facebook" | "Instagram" | "LinkedIn";

type PublishedPost = {
  id: string;
  rawPostId: string;
  title: string;
  content: string;
  platform: Platform;
  date: string;
  permalink: string;
  mediaUrl?: string;
  mediaType?: string;
};

type PlatformStatus = {
  loading: boolean;
  error: string | null;
};

type RawPost = {
  id?: string;
  message?: string;
  caption?: string;
  created_time?: string;
  timestamp?: string;
  permalink_url?: string;
  permalink?: string;
  full_picture?: string;
  media_url?: string;
  media_type?: string;
  attachments?: {
    data?: Array<{
      type?: string;
      media?: {
        image?: {
          src?: string;
        };
      };
    }>;
  };
};

const platformStyles: Record<Platform, string> = {
  Facebook: "bg-blue-400/10 text-blue-400 border-blue-400/20",
  Instagram: "bg-pink-400/10 text-pink-400 border-pink-400/20",
  LinkedIn: "bg-sky-400/10 text-sky-400 border-sky-400/20",
};

const LINKEDIN_PAUSED =
  "LinkedIn post management is paused until the required API permissions are available.";

const formatDate = (date: string) => {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

function getPostArray(data: unknown): RawPost[] {
  if (!data || typeof data !== "object") return [];

  const response = data as { data?: unknown };

  if (!Array.isArray(response.data)) return [];

  return response.data as RawPost[];
}

function getPostTitle(content: string) {
  if (!content.trim()) return "Untitled post";

  const firstLine = content
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine) return "Untitled post";

  return firstLine.length > 65
    ? `${firstLine.slice(0, 65)}...`
    : firstLine;
}

function normalizePosts(
  rawPosts: RawPost[],
  platform: Platform
): PublishedPost[] {
  return rawPosts
    .filter((post) => post.id)
    .map((post) => {
      const content = post.message || post.caption || "";

      const attachmentImage =
        post.attachments?.data?.[0]?.media?.image?.src;

      const mediaUrl =
        post.full_picture ||
        attachmentImage ||
        post.media_url ||
        undefined;

      return {
        id: `${platform}-${post.id}`,
        rawPostId: post.id!,
        title: getPostTitle(content),
        content: content || "No caption available.",
        platform,
        date: post.created_time || post.timestamp || "",
        permalink: post.permalink_url || post.permalink || "",
        mediaUrl,
        mediaType:
          post.media_type ||
          post.attachments?.data?.[0]?.type ||
          undefined,
      };
    });
}

export default function PublishedPosts() {
  const router = useRouter();

  const [posts, setPosts] = useState<PublishedPost[]>([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selectedPost, setSelectedPost] =
    useState<PublishedPost | null>(null);

  const [editingPost, setEditingPost] =
    useState<PublishedPost | null>(null);

  const [editText, setEditText] = useState("");

  const [managingPostId, setManagingPostId] =
    useState<string | null>(null);

  const [managementError, setManagementError] =
    useState<string | null>(null);

  const [managementSuccess, setManagementSuccess] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [platformStatus, setPlatformStatus] = useState<
    Record<Platform, PlatformStatus>
  >({
    Facebook: { loading: true, error: null },
    Instagram: { loading: true, error: null },
    LinkedIn: { loading: false, error: LINKEDIN_PAUSED },
  });

  const loadPosts = useCallback(async () => {
    setLoading(true);

    setPlatformStatus({
      Facebook: { loading: true, error: null },
      Instagram: { loading: true, error: null },
      LinkedIn: { loading: false, error: LINKEDIN_PAUSED },
    });

    try {
      const results = await Promise.all([
        callSocialPilotTool("facebook_get_recent_posts", {
          limit: 25,
        }),
        callSocialPilotTool("instagram_get_recent_posts", {
          limit: 25,
        }),
      ]);

      const platforms: Platform[] = ["Facebook", "Instagram"];
      const allPosts: PublishedPost[] = [];

      const nextStatus: Record<Platform, PlatformStatus> = {
        Facebook: { loading: false, error: null },
        Instagram: { loading: false, error: null },
        LinkedIn: { loading: false, error: LINKEDIN_PAUSED },
      };

      results.forEach((result, index) => {
        const platform = platforms[index];

        if (!result.success) {
          nextStatus[platform].error =
            result.message || `Unable to retrieve ${platform} posts.`;
          return;
        }

        allPosts.push(
          ...normalizePosts(getPostArray(result.data), platform)
        );
      });

      allPosts.sort((a, b) => {
        const dateA = new Date(a.date).getTime() || 0;
        const dateB = new Date(b.date).getTime() || 0;
        return dateB - dateA;
      });

      setPosts(allPosts);
      setPlatformStatus(nextStatus);
      setLastUpdated(new Date());
    } catch {
      setPlatformStatus({
        Facebook: {
          loading: false,
          error: "Unable to retrieve Facebook posts.",
        },
        Instagram: {
          loading: false,
          error: "Unable to retrieve Instagram posts.",
        },
        LinkedIn: {
          loading: false,
          error: LINKEDIN_PAUSED,
        },
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleDeletePost = async (post: PublishedPost) => {
    if (post.platform !== "Facebook" && post.platform !== "Instagram") {
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete this ${post.platform} post?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setManagingPostId(post.id);
    setManagementError(null);
    setManagementSuccess(null);

    try {
      const toolName =
        post.platform === "Facebook"
          ? "facebook_delete_post"
          : "instagram_delete_media";

      const args =
        post.platform === "Facebook"
          ? { post_id: post.rawPostId }
          : {
              media_id: post.rawPostId,
              confirm: true,
            };

      const result = await callSocialPilotTool(toolName, args);

      if (!result.success) {
        throw new Error(
          result.message || `Failed to delete the ${post.platform} post.`
        );
      }

      setSelectedPost(null);
      setEditingPost(null);

      setManagementSuccess(
        `${post.platform} post deleted successfully.`
      );

      await loadPosts();
    } catch (error) {
      setManagementError(
        error instanceof Error
          ? error.message
          : "Unable to delete this post."
      );
    } finally {
      setManagingPostId(null);
    }
  };

  const openFacebookEditor = (post: PublishedPost) => {
    if (post.platform !== "Facebook") return;

    setManagementError(null);
    setManagementSuccess(null);

    setEditText(
      post.content === "No caption available." ? "" : post.content
    );

    setEditingPost(post);
    setSelectedPost(null);
  };

  const handleUpdateFacebookPost = async () => {
    if (!editingPost || editingPost.platform !== "Facebook") {
      return;
    }

    if (!editText.trim()) {
      setManagementError("Post text cannot be empty.");
      return;
    }

    if (editText.trim() === editingPost.content) {
      setManagementError("No changes have been made.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to update this Facebook post?"
    );

    if (!confirmed) return;

    setManagingPostId(editingPost.id);
    setManagementError(null);
    setManagementSuccess(null);

    try {
      const result = await callSocialPilotTool(
        "facebook_update_post",
        {
          post_id: editingPost.rawPostId,
          new_text: editText.trim(),
          confirm: true,
        }
      );

      if (!result.success) {
        throw new Error(
          result.message || "Failed to update the Facebook post."
        );
      }

      setEditingPost(null);

      setManagementSuccess(
        "Facebook post updated successfully."
      );

      await loadPosts();
    } catch (error) {
      setManagementError(
        error instanceof Error
          ? error.message
          : "Unable to update this post."
      );
    } finally {
      setManagingPostId(null);
    }
  };

  const filteredPosts = useMemo(() => {
    return posts
      .filter(
        (post) => filter === "All" || post.platform === filter
      )
      .filter((post) =>
        `${post.title} ${post.content} ${post.platform}`
          .toLowerCase()
          .includes(search.toLowerCase())
      );
  }, [posts, filter, search]);

  const platformCounts: Record<Platform, number> = {
    Facebook: posts.filter(
      (post) => post.platform === "Facebook"
    ).length,
    Instagram: posts.filter(
      (post) => post.platform === "Instagram"
    ).length,
    LinkedIn: 0,
  };

  return (
    <main className="sp-published-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      {/* HEADER */}

      <header className="sp-published-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-4 lg:px-10">
          <div className="flex items-center gap-4">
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
              <h1 className="text-lg font-semibold">
                Published Posts
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setManagementError(null);
                setManagementSuccess(null);
                void loadPosts();
              }}
              disabled={loading || managingPostId !== null}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-3 text-xs font-semibold text-gray-300 transition hover:border-[#FF641F]/50 hover:text-[#FF8547] disabled:opacity-40"
            >
              <span className={loading ? "animate-spin" : ""}>↻</span>
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={() => router.push("/studio")}
              className="sp-published-create rounded-xl px-4 py-3 text-xs font-bold transition"
            >
              + Create post
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10 lg:py-10">
        {/* INTRO */}

        <div className="mb-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
            CONTENT / HISTORY
          </p>

          <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
            Published
            <br />
            <span className="text-[#FF641F]">content.</span>
          </h2>

          <p className="mt-4 max-w-xl text-sm leading-6 text-gray-500">
            Find, review, and manage your published social media posts in one place.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="sp-published-live flex items-center gap-2 rounded-full border border-white/10 bg-[#171717] px-3 py-2 text-[10px] text-gray-400">
              <span className="h-2 w-2 rounded-full bg-green-400" />
              Live account data
            </span>

            {lastUpdated && (
              <span className="text-[10px] text-gray-600">
                Last synced:{" "}
                {lastUpdated.toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
        </div>

        {/* NOTIFICATIONS */}

        {managementSuccess && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-green-500/20 bg-green-500/[0.06] px-4 py-3">
            <p className="text-xs text-green-400">
              ✓ {managementSuccess}
            </p>

            <button
              onClick={() => setManagementSuccess(null)}
              className="text-gray-500 hover:text-white"
              aria-label="Dismiss success message"
            >
              ×
            </button>
          </div>
        )}

        {managementError && !editingPost && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-4 py-3">
            <p className="text-xs text-red-400">
              {managementError}
            </p>

            <button
              onClick={() => setManagementError(null)}
              className="text-gray-500 hover:text-white"
              aria-label="Dismiss error message"
            >
              ×
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Published posts",
              value: posts.length,
              note: "Retrieved from connected accounts",
            },
            {
              label: "Facebook posts",
              value: platformCounts.Facebook,
              note: "Live Facebook Page history",
            },
            {
              label: "Instagram posts",
              value: platformCounts.Instagram,
              note: "Live Instagram account history",
            },
            {
              label: "LinkedIn posts",
              value: "Paused",
              note: "Waiting for API permissions",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="sp-published-stat rounded-2xl border border-white/[0.08] bg-[#171717] p-5"
            >
              <p className="text-xs text-gray-500">{stat.label}</p>

              <p className="mt-3 text-3xl font-bold">
                {loading ? (
                  <span className="text-gray-600">...</span>
                ) : (
                  stat.value
                )}
              </p>

              <p className="mt-2 text-[10px] text-gray-600">
                {stat.note}
              </p>
            </div>
          ))}
        </div>

        {/* PUBLISHED POSTS TABLE */}

        <section className="sp-published-panel overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717]">
          <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] p-5 md:flex-row md:items-center md:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Your content
              </p>

              <h3 className="mt-2 text-xl font-bold">
                Published posts
              </h3>

              <p className="mt-1 text-[10px] text-gray-600">
                Select Details to view or manage a post.
              </p>
            </div>

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search posts..."
              className="sp-published-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-xs text-white outline-none transition placeholder:text-gray-600 focus:border-[#FF641F]/60 md:max-w-[260px]"
            />
          </div>

          {/* FILTERS */}

          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] px-5 py-4 md:px-6">
            {["All", "Facebook", "Instagram"].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`sp-published-filter-button rounded-lg px-3 py-2 text-[11px] font-medium transition ${
                  filter === item ? "sp-published-filter-active" : ""
                }`}
              >
                {item}

                {!loading && item !== "All" && (
                  <span className="ml-2 opacity-60">
                    {platformCounts[item as Platform]}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* TABLE */}

          {loading ? (
            <div className="px-5 py-20 text-center">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-[#FF641F]" />

              <p className="text-sm font-semibold text-gray-400">
                Loading published posts...
              </p>

              <p className="mt-2 text-xs text-gray-600">
                Retrieving your Facebook and Instagram content.
              </p>
            </div>
          ) : filteredPosts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead>
                  <tr className="sp-published-table-head border-b border-white/[0.08] bg-[#101010]">
                    <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Post details
                    </th>
                    <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Platform
                    </th>
                    <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Published date
                    </th>
                    <th className="px-6 py-4 text-right text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.06]">
                  {filteredPosts.map((post) => (
                    <tr
                      key={post.id}
                      className="sp-published-table-row transition hover:bg-white/[0.02]"
                    >
                      <td className="max-w-[420px] px-6 py-5">
                        <p className="truncate text-sm font-semibold text-gray-200">
                          {post.title}
                        </p>

                        <p className="mt-1 line-clamp-1 text-xs text-gray-500">
                          {post.content}
                        </p>
                      </td>

                      <td className="px-6 py-5">
                        <span
                          className={`inline-flex rounded-md border px-2.5 py-1 text-[10px] font-semibold ${platformStyles[post.platform]}`}
                        >
                          {post.platform}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-5 text-xs text-gray-400">
                        {formatDate(post.date)}
                      </td>

                      <td className="px-6 py-5 text-right">
                        <button
                          onClick={() => {
                            setManagementError(null);
                            setSelectedPost(post);
                          }}
                          disabled={managingPostId !== null}
                          className="rounded-lg border border-[#FF641F]/30 bg-[#FF641F]/[0.06] px-4 py-2 text-[10px] font-bold text-[#FF8547] transition hover:bg-[#FF641F]/15 disabled:opacity-40"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-16 text-center">
              <div className="sp-published-empty-icon mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#101010] text-xl text-gray-500">
                ◇
              </div>

              <p className="text-sm font-semibold text-gray-400">
                {posts.length === 0
                  ? "No posts could be retrieved"
                  : "No matching posts found"}
              </p>

              <p className="mt-2 text-xs text-gray-600">
                {posts.length === 0
                  ? "Check your platform connections and refresh the archive."
                  : "Try another search or platform filter."}
              </p>

              <button
                onClick={() => {
                  setSearch("");
                  setFilter("All");

                  if (posts.length === 0) {
                    void loadPosts();
                  }
                }}
                className="mt-5 rounded-lg border border-white/10 px-4 py-2 text-xs text-gray-400 transition hover:border-[#FF641F]/50 hover:text-[#FF8547]"
              >
                {posts.length === 0 ? "Try again" : "Clear filters"}
              </button>
            </div>
          )}
        </section>

        {/* PLATFORM LIMITATIONS */}

        <div className="sp-published-notice mt-6 rounded-2xl border border-white/[0.08] bg-[#171717] p-5">
          <p className="text-xs font-semibold text-gray-300">
            Post management
          </p>

          <p className="mt-2 text-xs leading-5 text-gray-500">
            Facebook posts support text editing and deletion.
            Instagram posts support deletion, but editing existing
            captions is not supported by the connected API.
            LinkedIn post management is paused until the required
            API permissions are available.
          </p>
        </div>
      </div>

      {/* POST DETAILS DIALOG */}

      {selectedPost && (
        <div
          className="sp-published-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-5 backdrop-blur-sm"
          onClick={() => {
            if (managingPostId === null) {
              setSelectedPost(null);
            }
          }}
        >
          <div
            className="sp-published-modal my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-[#171717] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  POST DETAILS
                </p>
                <h3 className="mt-2 text-xl font-bold">
                  Published post
                </h3>
              </div>

              <button
                onClick={() => setSelectedPost(null)}
                disabled={managingPostId !== null}
                className="text-xl text-gray-500 hover:text-white disabled:opacity-40"
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2 py-1 text-[9px] font-semibold ${platformStyles[selectedPost.platform]}`}
              >
                {selectedPost.platform}
              </span>

              <span className="text-[10px] text-gray-500">
                {formatDate(selectedPost.date)}
              </span>

              {selectedPost.mediaType && (
                <span className="rounded-md border border-white/10 px-2 py-1 text-[9px] text-gray-500">
                  {selectedPost.mediaType}
                </span>
              )}
            </div>

            <h4 className="text-lg font-bold">
              {selectedPost.title}
            </h4>

            {selectedPost.mediaUrl && (
              <div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-[#101010]">
                {selectedPost.mediaType?.toUpperCase() === "VIDEO" ? (
                  <video
                    src={selectedPost.mediaUrl}
                    controls
                    className="max-h-72 w-full object-contain"
                  />
                ) : (
                  <img
                    src={selectedPost.mediaUrl}
                    alt="Published post media"
                    className="max-h-72 w-full object-contain"
                  />
                )}
              </div>
            )}

            <div className="sp-published-content mt-5 max-h-52 overflow-y-auto rounded-xl border border-white/[0.07] bg-[#101010] p-4">
              <p className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
                {selectedPost.content}
              </p>
            </div>

            <div className="mt-5 space-y-3 border-t border-white/[0.08] pt-5">
              <div className="flex justify-between gap-4 text-xs">
                <span className="text-gray-500">Platform</span>
                <span>{selectedPost.platform}</span>
              </div>

              <div className="flex justify-between gap-4 text-xs">
                <span className="text-gray-500">Published</span>
                <span className="text-right">
                  {formatDate(selectedPost.date)}
                </span>
              </div>

              <div className="flex justify-between gap-4 text-xs">
                <span className="text-gray-500">Post ID</span>
                <span className="max-w-[65%] truncate text-gray-400">
                  {selectedPost.rawPostId}
                </span>
              </div>
            </div>

            {managementError && (
              <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3">
                <p className="text-xs text-red-400">
                  {managementError}
                </p>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              {selectedPost.platform === "Facebook" && (
                <button
                  onClick={() => openFacebookEditor(selectedPost)}
                  disabled={managingPostId !== null}
                  className="rounded-xl border border-blue-400/20 bg-blue-400/[0.06] py-3 text-xs font-bold text-blue-400 transition hover:bg-blue-400/10 disabled:opacity-40"
                >
                  Edit post
                </button>
              )}

              {(selectedPost.platform === "Facebook" ||
                selectedPost.platform === "Instagram") && (
                <button
                  onClick={() => void handleDeletePost(selectedPost)}
                  disabled={managingPostId !== null}
                  className="rounded-xl border border-red-500/20 bg-red-500/[0.06] py-3 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-40"
                >
                  {managingPostId === selectedPost.id
                    ? "Deleting..."
                    : "Delete post"}
                </button>
              )}

              {selectedPost.permalink && (
                <a
                  href={selectedPost.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sp-published-primary-action col-span-2 rounded-xl py-3 text-center text-xs font-bold transition"
                >
                  View original post ↗
                </a>
              )}

              <button
                onClick={() => setSelectedPost(null)}
                disabled={managingPostId !== null}
                className="col-span-2 rounded-xl border border-white/10 py-3 text-xs font-semibold text-gray-400 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FACEBOOK EDIT DIALOG */}

      {editingPost && (
        <div
          className="sp-published-overlay fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/85 p-5 backdrop-blur-sm"
          onClick={() => {
            if (managingPostId === null) {
              setEditingPost(null);
              setManagementError(null);
            }
          }}
        >
          <div
            className="sp-published-modal my-auto w-full max-w-xl rounded-2xl border border-white/10 bg-[#171717] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#FF641F]">
                  FACEBOOK / CONTENT MANAGEMENT
                </p>

                <h3 className="mt-2 text-xl font-bold">
                  Edit published post
                </h3>
              </div>

              <button
                onClick={() => {
                  if (managingPostId === null) {
                    setEditingPost(null);
                    setManagementError(null);
                  }
                }}
                disabled={managingPostId !== null}
                className="text-xl text-gray-500 hover:text-white disabled:opacity-40"
                aria-label="Close editor"
              >
                ×
              </button>
            </div>

            <div className="sp-published-info mb-5 rounded-xl border border-blue-400/15 bg-blue-400/[0.04] p-3">
              <p className="text-[10px] leading-5 text-blue-300">
                You are editing an existing Facebook Page post.
                Your changes will be sent to Facebook after confirmation.
              </p>
            </div>

            <label className="mb-2 block text-xs font-semibold text-gray-300">
              Post content
            </label>

            <textarea
              value={editText}
              onChange={(event) => setEditText(event.target.value)}
              disabled={managingPostId !== null}
              rows={9}
              maxLength={63206}
              placeholder="Write your updated Facebook post..."
              className="sp-published-input w-full resize-y rounded-xl border border-white/10 bg-[#101010] p-4 text-sm leading-6 text-white outline-none transition placeholder:text-gray-600 focus:border-[#FF641F]/60 disabled:opacity-50"
            />

            <div className="mt-2 flex items-center justify-between text-[10px] text-gray-600">
              <span>Review your changes before saving.</span>
              <span>{editText.length} characters</span>
            </div>

            {managementError && (
              <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3">
                <p className="text-xs text-red-400">
                  {managementError}
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                onClick={() => {
                  setEditingPost(null);
                  setManagementError(null);
                }}
                disabled={managingPostId !== null}
                className="flex-1 rounded-xl border border-white/10 py-3 text-xs font-semibold text-gray-400 transition hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                Cancel
              </button>

              <button
                onClick={() => void handleUpdateFacebookPost()}
                disabled={
                  managingPostId !== null ||
                  !editText.trim() ||
                  editText.trim() === editingPost.content
                }
                className="sp-published-save flex-1 rounded-xl py-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                {managingPostId === editingPost.id
                  ? "Updating..."
                  : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
