"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/navigation";

type MediaAsset = {
  id: number;
  name: string;
  type: "Image" | "Video";
  size: string;
  date: string;
  url: string;
};

export default function MediaLibrary() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"Grid" | "List">("Grid");
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const uploadFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);

    const validFiles = files.filter(
      (file) =>
        (file.type.startsWith("image/") ||
          file.type.startsWith("video/")) &&
        file.size <= 50 * 1024 * 1024
    );

    if (validFiles.length !== files.length) {
      alert(
        "Some files were skipped. Only images and videos up to 50 MB are accepted."
      );
    }

    const newAssets = validFiles.map((file) => ({
      id: Date.now() + Math.random(),
      name: file.name,
      type: file.type.startsWith("video/")
        ? ("Video" as const)
        : ("Image" as const),
      size: formatSize(file.size),
      date: new Date().toLocaleDateString(),
      url: URL.createObjectURL(file),
    }));

    setAssets((current) => [...newAssets, ...current]);
    event.target.value = "";
  };

  const deleteAsset = (id: number) => {
    const asset = assets.find((item) => item.id === id);

    if (!asset) return;

    const confirmed = window.confirm(
      `Remove "${asset.name}" from this library?`
    );

    if (!confirmed) return;

    URL.revokeObjectURL(asset.url);
    setAssets((current) => current.filter((item) => item.id !== id));
    setSelectedAsset(null);
  };

  const filteredAssets = assets.filter((asset) => {
    const matchesFilter = filter === "All" || asset.type === filter;
    const matchesSearch = asset.name
      .toLowerCase()
      .includes(search.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  return (
    <main className="sp-media-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      {/* Header */}
      <header className="sp-media-header sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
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
              <h1 className="text-lg font-semibold">Media Library</h1>
            </div>
          </div>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="sp-media-primary rounded-xl bg-[#FF641F] px-4 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
          >
            + Upload media
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10 lg:py-10">
        {/* Intro */}
        <div className="mb-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
              ASSETS / UPLOADS / ORGANISATION
            </p>

            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
              Your creative
              <br />
              <span className="text-[#FF641F]">workspace.</span>
            </h2>

            <p className="mt-4 max-w-xl text-sm leading-6 text-gray-500">
              Keep your images and videos organised in one central place,
              ready for your next social media post.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="sp-media-stat rounded-xl border border-white/10 bg-[#171717] px-5 py-4">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">
                Total assets
              </p>
              <p className="mt-2 text-2xl font-bold">{assets.length}</p>
            </div>

            <div className="sp-media-stat rounded-xl border border-white/10 bg-[#171717] px-5 py-4">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">
                Storage used
              </p>
              <p className="mt-2 text-2xl font-bold">
                {assets.length}
                <span className="ml-1 text-xs font-normal text-gray-500">
                  files
                </span>
              </p>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={uploadFiles}
          className="hidden"
        />

        {/* Upload area */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="sp-media-upload mb-7 flex min-h-[170px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#FF641F]/40 bg-[#FF641F]/[0.035] p-6 text-center transition hover:border-[#FF641F] hover:bg-[#FF641F]/[0.07]"
        >
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF641F] text-2xl font-light text-black">
            +
          </span>

          <span className="text-sm font-semibold">
            Drop your creative assets here
          </span>

          <span className="mt-2 text-xs text-gray-500">
            Or click to browse · Images and videos · Maximum 50 MB per file
          </span>
        </button>

        {/* Library */}
        <section className="sp-media-library overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717]">
          <div className="flex flex-col justify-between gap-5 border-b border-white/[0.08] p-5 md:flex-row md:items-center md:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Your collection
              </p>
              <h3 className="mt-2 text-xl font-bold">All media</h3>
            </div>

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search files..."
              className="sp-media-input w-full rounded-xl border border-white/10 bg-[#101010] px-4 py-3 text-xs text-white outline-none transition placeholder:text-gray-600 focus:border-[#FF641F]/60 md:max-w-[250px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 md:px-6">
            <div className="flex flex-wrap gap-2">
              {["All", "Image", "Video"].map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={`sp-media-filter rounded-lg px-3 py-2 text-[11px] font-medium transition ${
                    filter === item
                      ? "bg-[#FF641F] text-black"
                      : "border border-white/10 text-gray-500 hover:text-white"
                  }`}
                >
                  {item === "Image"
                    ? "Images"
                    : item === "Video"
                      ? "Videos"
                      : item}
                </button>
              ))}
            </div>

            <div className="sp-media-view-toggle flex gap-1 rounded-lg border border-white/10 bg-[#101010] p-1">
              {(["Grid", "List"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => setView(item)}
                  className={`rounded-md px-3 py-2 text-[10px] font-medium transition ${
                    view === item
                      ? "bg-[#FF641F] text-black"
                      : "text-gray-500 hover:text-white"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 md:p-6">
            {filteredAssets.length === 0 ? (
              <div className="sp-media-empty flex min-h-[260px] flex-col items-center justify-center text-center">
                <div className="sp-media-empty-icon mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#111111] text-2xl text-gray-600">
                  ▧
                </div>

                <p className="text-sm font-semibold text-gray-400">
                  {search || filter !== "All"
                    ? "No matching files found"
                    : "Your library is empty"}
                </p>

                <p className="mt-2 max-w-xs text-xs leading-5 text-gray-600">
                  Upload images and videos to start building your creative
                  asset library.
                </p>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 rounded-xl border border-[#FF641F]/40 px-4 py-3 text-xs font-semibold text-[#FF8547] transition hover:bg-[#FF641F]/10"
                >
                  Upload your first asset
                </button>
              </div>
            ) : view === "Grid" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {filteredAssets.map((asset) => (
                  <article
                    key={asset.id}
                    className="sp-media-asset group overflow-hidden rounded-xl border border-white/[0.08] bg-[#111111] transition hover:border-[#FF641F]/40"
                  >
                    <button
                      onClick={() => setSelectedAsset(asset)}
                      className="block w-full text-left"
                    >
                      <div className="sp-media-preview flex h-48 items-center justify-center overflow-hidden bg-[#222222]">
                        {asset.type === "Image" ? (
                          <img
                            src={asset.url}
                            alt={asset.name}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <video
                            src={asset.url}
                            className="h-full w-full object-cover"
                            muted
                          />
                        )}
                      </div>

                      <div className="p-4">
                        <p className="truncate text-sm font-semibold">
                          {asset.name}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[10px] text-gray-500">
                            {asset.type} · {asset.size}
                          </span>
                          <span className="text-[10px] text-gray-600">
                            {asset.date}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="border-t border-white/[0.07] p-3">
                      <button
                        onClick={() => deleteAsset(asset.id)}
                        className="text-[10px] font-medium text-red-400 transition hover:text-red-300"
                      >
                        Remove asset
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {filteredAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="sp-media-list-row flex items-center gap-4 py-4"
                  >
                    <button
                      onClick={() => setSelectedAsset(asset)}
                      className="sp-media-preview h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#222222]"
                    >
                      {asset.type === "Image" ? (
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <video
                          src={asset.url}
                          className="h-full w-full object-cover"
                          muted
                        />
                      )}
                    </button>

                    <button
                      onClick={() => setSelectedAsset(asset)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-semibold">
                        {asset.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {asset.type} · {asset.size} · {asset.date}
                      </p>
                    </button>

                    <button
                      onClick={() => deleteAsset(asset.id)}
                      className="rounded-lg border border-red-500/20 px-3 py-2 text-[10px] text-red-400 transition hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="sp-media-notice mt-6 rounded-2xl border border-[#FF641F]/15 bg-[#FF641F]/[0.04] p-5">
          <p className="text-xs font-semibold text-[#FF8547]">
            Local media preview
          </p>
          <p className="mt-2 text-xs leading-5 text-gray-500">
            Uploaded files currently use temporary browser memory. They
            disappear when the page is refreshed. Permanent storage,
            Cloudinary integration, and reuse in published posts will be
            implemented in the backend stage.
          </p>
        </div>
      </div>

      {/* Asset details modal */}
      {selectedAsset && (
        <div
          className="sp-media-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-5 backdrop-blur-sm"
          onClick={() => setSelectedAsset(null)}
        >
          <div
            className="sp-media-modal w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#171717]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] p-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF641F]">
                  ASSET DETAILS
                </p>
                <h3 className="mt-2 max-w-[300px] truncate text-sm font-semibold">
                  {selectedAsset.name}
                </h3>
              </div>

              <button
                onClick={() => setSelectedAsset(null)}
                aria-label="Close details"
                className="text-xl text-gray-500 hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="sp-media-modal-preview max-h-[55vh] bg-[#101010]">
              {selectedAsset.type === "Image" ? (
                <img
                  src={selectedAsset.url}
                  alt={selectedAsset.name}
                  className="max-h-[55vh] w-full object-contain"
                />
              ) : (
                <video
                  src={selectedAsset.url}
                  controls
                  className="max-h-[55vh] w-full"
                />
              )}
            </div>

            <div className="space-y-3 p-5">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">File type</span>
                <span>{selectedAsset.type}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">File size</span>
                <span>{selectedAsset.size}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Added</span>
                <span>{selectedAsset.date}</span>
              </div>

              <button
                onClick={() => deleteAsset(selectedAsset.id)}
                className="mt-3 w-full rounded-xl border border-red-500/20 py-3 text-xs font-semibold text-red-400 transition hover:bg-red-500/10"
              >
                Remove asset
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}