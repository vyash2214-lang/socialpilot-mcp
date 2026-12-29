
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Platform = "Facebook" | "Instagram" | "LinkedIn";

type CalendarPost = {
  id: number;
  title: string;
  date: string;
  time: string;
  platform: Platform;
  status: "Scheduled" | "Draft";
  content: string;
};

const initialPosts: CalendarPost[] = [
  {
    id: 1,
    title: "Introducing SocialPilot",
    date: "2026-12-24",
    time: "10:00",
    platform: "Facebook",
    status: "Scheduled",
    content: "A new way to manage your social media workflow.",
  },
  {
    id: 2,
    title: "Developer journey update",
    date: "2026-12-26",
    time: "12:30",
    platform: "LinkedIn",
    status: "Scheduled",
    content: "Sharing progress, lessons, and what comes next.",
  },
  {
    id: 3,
    title: "Behind the scenes",
    date: "2026-12-28",
    time: "18:00",
    platform: "Instagram",
    status: "Scheduled",
    content: "A look behind the scenes of building SocialPilot.",
  },
  {
    id: 4,
    title: "Weekly tech insights",
    date: "2026-12-30",
    time: "09:00",
    platform: "LinkedIn",
    status: "Draft",
    content: "A few interesting ideas from this week's development.",
  },
];

const platformColors: Record<Platform, string> = {
  Facebook: "text-orange-300 border-orange-400/20 bg-orange-400/10",
  Instagram: "text-orange-300 border-orange-400/20 bg-orange-400/10",
  LinkedIn: "text-orange-300 border-orange-400/20 bg-orange-400/10",
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export default function ContentCalendar() {
  const router = useRouter();

  const [currentDate, setCurrentDate] = useState(
    new Date(2026, 11, 23)
  );
  const [selectedDate, setSelectedDate] = useState("2026-12-24");
  const [todayDate, setTodayDate] = useState<string | null>(null);
  const [filter, setFilter] = useState("All");
  const [posts, setPosts] = useState(initialPosts);

  useEffect(() => {
    setTodayDate(formatDate(new Date()));
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [year, month]);

  const visiblePosts = posts.filter(
    (post) => filter === "All" || post.platform === filter
  );

  const selectedPosts = visiblePosts.filter(
    (post) => post.date === selectedDate
  );

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const changeMonth = (amount: number) => {
    const nextMonth = new Date(year, month + amount, 1);
    setCurrentDate(nextMonth);
    setSelectedDate(formatDate(nextMonth));
  };

  const openStudio = () => {
    router.push("/studio");
  };

  const addDraft = () => {
    const newPost: CalendarPost = {
      id: Date.now(),
      title: "New post draft",
      date: selectedDate,
      time: "12:00",
      platform: "Facebook",
      status: "Draft",
      content: "Your new draft is ready to edit in Publishing Studio.",
    };

    setPosts((current) => [...current, newPost]);
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(formatDate(today));
    setTodayDate(formatDate(today));
  };

  const selectedDateLabel = new Date(
    `${selectedDate}T12:00:00`
  ).toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="sp-calendar-page min-h-screen bg-[#0B0B0B] text-[#F2F0ED]">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0B0B]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-4 lg:px-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#FF641F]">
              SOCIALPILOT
            </p>
            <h1 className="text-lg font-semibold">Content Calendar</h1>
          </div>

          <button
            onClick={openStudio}
            className="rounded-xl bg-[#FF641F] px-4 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
          >
            + Create post
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10 lg:py-10">
        <div className="mb-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#FF641F]">
              PLAN / ORGANISE / PUBLISH
            </p>
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
              Your content,
              <br />
              <span className="text-[#FF641F]">in perspective.</span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-gray-500">
              Keep track of your publishing schedule and organise your
              upcoming social media content.
            </p>
          </div>

          <div className="flex gap-3">
<div className="sp-calendar-stat rounded-xl border border-white/10 bg-[#171717] px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">
                Scheduled
              </p>
              <p className="mt-1 text-xl font-bold">
                {posts.filter((post) => post.status === "Scheduled").length}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#171717] px-4 py-3">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">
                Drafts
              </p>
              <p className="mt-1 text-xl font-bold">
                {posts.filter((post) => post.status === "Draft").length}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_350px]">
          <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171717]">
            <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] p-5 sm:flex-row sm:items-center md:p-6">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-gray-500">
                  Publishing overview
                </p>
                <h3 className="mt-2 text-2xl font-bold">{monthName}</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => changeMonth(-1)}
                  className="h-10 w-10 rounded-lg border border-white/10 text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
                  aria-label="Previous month"
                >
                  ←
                </button>
                <button
                  onClick={goToToday}
                  className="rounded-lg border border-white/10 px-4 py-3 text-xs font-medium text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
                >
                  Today
                </button>
                <button
                  onClick={() => changeMonth(1)}
                  className="h-10 w-10 rounded-lg border border-white/10 text-gray-400 transition hover:border-[#FF641F] hover:text-[#FF641F]"
                  aria-label="Next month"
                >
                  →
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 md:px-6">
              <div className="flex flex-wrap gap-2">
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

              <span className="text-[11px] text-gray-600">
                {visiblePosts.length} posts shown
              </span>
            </div>

            <div className="grid grid-cols-7 border-b border-white/[0.08]">
              {weekdays.map((day) => (
                <div
                  key={day}
                  className="py-4 text-center text-[10px] font-semibold uppercase tracking-wider text-gray-600"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {calendarDays.map((day, index) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="min-h-[105px] border-b border-r border-white/[0.05] bg-[#111111]/40 sm:min-h-[135px]"
                    />
                  );
                }

                const dateKey = formatDate(new Date(year, month, day));
                const dayPosts = visiblePosts.filter(
                  (post) => post.date === dateKey
                );
                const isSelected = selectedDate === dateKey;
                const isToday = todayDate === dateKey;

                return (
                  <button
                    key={dateKey}
                    onClick={() => setSelectedDate(dateKey)}
                    className={`min-h-[105px] overflow-hidden border-b border-r border-white/[0.05] p-2 text-left transition sm:min-h-[135px] sm:p-3 ${
                      isSelected
                        ? "bg-[#FF641F]/[0.09] ring-1 ring-inset ring-[#FF641F]/50"
                        : "hover:bg-white/[0.025]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-semibold ${
                          isToday
                            ? "bg-[#FF641F] text-black"
                            : isSelected
                              ? "text-[#FF8547]"
                              : "text-gray-400"
                        }`}
                      >
                        {day}
                      </span>

                      {dayPosts.length > 0 && (
                        <span className="text-[9px] text-gray-600">
                          {dayPosts.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      {dayPosts.slice(0, 2).map((post) => (
                        <div
                          key={post.id}
                          className="truncate rounded-md border border-[#FF641F]/20 bg-[#FF641F]/[0.08] px-1.5 py-1 text-[9px] font-medium text-[#FF8547]"
                        >
                          <span className="hidden sm:inline">
                            {post.time} ·{" "}
                          </span>
                          {post.title}
                        </div>
                      ))}

                      {dayPosts.length > 2 && (
                        <p className="px-1 text-[9px] text-gray-500">
                          +{dayPosts.length - 2} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-5 px-5 py-4 md:px-6">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#FF641F]" />
                <span className="text-[10px] text-gray-500">
                  Scheduled post
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full border border-gray-500" />
                <span className="text-[10px] text-gray-500">Draft</span>
              </div>
            </div>
          </section>

          <aside className="h-fit rounded-2xl border border-white/[0.08] bg-[#171717]">
            <div className="border-b border-white/[0.08] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Selected date
              </p>
              <h3 className="mt-2 text-lg font-bold">{selectedDateLabel}</h3>
              <p className="mt-1 text-xs text-gray-600">
                {selectedPosts.length} posts on this date
              </p>
            </div>

            <div className="space-y-3 p-5">
              {selectedPosts.length > 0 ? (
                selectedPosts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-white/[0.08] bg-[#111111] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-1 text-[9px] font-semibold ${platformColors[post.platform]}`}
                      >
                        {post.platform}
                      </span>
                      <span
                        className={`text-[9px] ${
                          post.status === "Scheduled"
                            ? "text-[#FF8547]"
                            : "text-gray-500"
                        }`}
                      >
                        {post.status}
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold">{post.title}</h4>
                    <p className="mt-2 text-xs leading-5 text-gray-500">
                      {post.content}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                      <span className="text-xs text-gray-500">
                        {post.time}
                      </span>
                      <button
                        onClick={openStudio}
                        className="text-[10px] font-semibold text-[#FF8547] hover:text-[#FF641F]"
                      >
                        Open studio →
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#222222] text-xl text-gray-500">
                    +
                  </div>
                  <p className="text-sm font-medium text-gray-400">
                    Nothing planned yet
                  </p>
                  <p className="mt-2 text-xs leading-5 text-gray-600">
                    This date is available for your next post.
                  </p>
                </div>
              )}

              <button
                onClick={addDraft}
                className="w-full rounded-xl border border-dashed border-[#FF641F]/40 px-4 py-3 text-xs font-semibold text-[#FF8547] transition hover:bg-[#FF641F]/[0.06]"
              >
                + Add draft to this date
              </button>

              <button
                onClick={openStudio}
                className="w-full rounded-xl bg-[#FF641F] px-4 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547]"
              >
                Create a post →
              </button>
            </div>
          </aside>
        </div>

        <div className="mt-6 rounded-2xl border border-[#FF641F]/15 bg-[#FF641F]/[0.04] p-5">
          <p className="text-xs font-semibold text-[#FF8547]">
            Calendar preview mode
          </p>
          <p className="mt-2 text-xs leading-5 text-gray-500">
            The calendar currently uses sample posts and temporary browser
            state. It is not yet connected to your real scheduled posts or
            backend. Changes made here will reset when the page is refreshed.
          </p>
        </div>
      </div>
    </main>
  );
}
