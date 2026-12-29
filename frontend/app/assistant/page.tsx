
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

const API_BASE = "";

const suggestions = [
  {
    number: "01",
    title: "Create a LinkedIn post",
    description: "Write a professional post about a project or achievement.",
    prompt: "Create a professional LinkedIn post announcing my latest project.",
    icon: "â†—",
  },
  {
    number: "02",
    title: "Review Facebook posts",
    description: "Retrieve and review your recent Facebook content.",
    prompt: "Show my recent Facebook posts.",
    icon: "â–¤",
  },
  {
    number: "03",
    title: "Prepare Instagram content",
    description: "Create an engaging Instagram announcement.",
    prompt: "Prepare an engaging Instagram announcement.",
    icon: "â—Ž",
  },
  {
    number: "04",
    title: "Cross-platform publishing",
    description: "Prepare an update for multiple social platforms.",
    prompt: "Prepare a social media update for all connected platforms.",
    icon: "â—ˆ",
  },
];

const platforms = [
  { name: "Facebook", initials: "f" },
  { name: "Instagram", initials: "â—Ž" },
  { name: "LinkedIn", initials: "in" },
];

type ChatMessage = {
  role: "user" | "model";
  content: string;
};

type PendingAction = {
  action_id: string;
  tool: string;
  arguments: Record<string, unknown>;
};


function formatActionResponse(tool: string, rawResult: unknown): string {
  let result: any = rawResult;

  // Unwrap nested JSON strings and result objects.
  for (let i = 0; i < 5; i++) {
    if (typeof result === "string") {
      try {
        result = JSON.parse(result);
        continue;
      } catch {
        break;
      }
    }

    if (
      result &&
      typeof result === "object" &&
      "result" in result
    ) {
      result = result.result;
      continue;
    }

    break;
  }

  if (!result || typeof result !== "object") {
    return "Your action has been processed.";
  }

  const data = result as Record<string, any>;

  if (data.success === false || data.isError === true) {
    return `The action could not be completed. ${data.message || data.error || "Please try again."}`;
  }

  const link = data.permalink || data.post_url || data.url;

  // Instagram and other social media publishing.
  if (data.published_media_id || data.permalink) {
    const platform = tool.toLowerCase().includes("instagram")
      ? "Instagram"
      : tool.toLowerCase().includes("facebook")
        ? "Facebook"
        : tool.toLowerCase().includes("linkedin")
          ? "LinkedIn"
          : "your social account";

    return `ðŸŽ‰ **Successfully published!**\n\nYour ${platform} post is now live.${link ? `\n\n[View published post](${link})` : ""}`;
  }

  // Content prepared, but not yet published.
  if (data.status === "awaiting_confirmation") {
    return `Your content is ready for review! âœ…\n\nThe media and caption have been prepared successfully. Nothing has been published yet.`;
  }

  if (data.cancelled) {
    return "The action was cancelled. No changes were made.";
  }

  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }

  return "Your action has been completed successfully.";
}


function renderInline(text: string): ReactNode[] {
  const pattern =
    /(\[[^\]]+\]\((?:\[(https?:\/\/[^\]]+)\]\((https?:\/\/[^)]+)\)|(https?:\/\/[^)\s]+))\)|https?:\/\/[^\s<]+|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

  const elements: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      elements.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (token.startsWith("[")) {
      const label = token.match(/^\[([^\]]+)\]/)?.[1] || "Open link";
      const url = match[3] || match[4] || match[2];

      if (url && /^https?:\/\//i.test(url)) {
        elements.push(
          <a
            key={key++}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#FF8547] underline underline-offset-4 hover:text-[#FF641F]"
          >
            {label} â†—
          </a>
        );
      } else {
        elements.push(token);
      }
    } else if (token.startsWith("http")) {
      const url = token.replace(/[.,!?;:]+$/, "");
      const punctuation = token.slice(url.length);

      elements.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-semibold text-[#FF8547] underline underline-offset-4 hover:text-[#FF641F]"
        >
          {url}
        </a>
      );
      elements.push(punctuation);
    } else if (token.startsWith("**")) {
      elements.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      elements.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`")) {
      elements.push(
        <code
          key={key++}
          className="rounded bg-white/10 px-1.5 py-0.5 text-[#FF8547]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    elements.push(text.slice(lastIndex));
  }

  return elements;
}

function MessageContent({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];

  let paragraph: string[] = [];
  let listItems: { text: string; ordered: boolean }[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(
        <p key={`p-${blocks.length}`} className="mb-3 last:mb-0">
          {renderInline(paragraph.join(" "))}
        </p>
      );
      paragraph = [];
    }
  };

  const flushList = () => {
    if (!listItems.length) return;

    const ordered = listItems[0].ordered;
    const ListTag = ordered ? "ol" : "ul";

    blocks.push(
      <ListTag
        key={`list-${blocks.length}`}
        className={`mb-3 space-y-1 pl-6 ${
          ordered ? "list-decimal" : "list-disc"
        }`}
      >
        {listItems.map((item, index) => (
          <li key={index}>{renderInline(item.text)}</li>
        ))}
      </ListTag>
    );

    listItems = [];
  };

  lines.forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    const bullet = trimmed.match(/^(?:[-*â€¢])\s+(.+)/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)/);

    if (bullet || numbered) {
      flushParagraph();

      const ordered = Boolean(numbered);
      const text = (bullet || numbered)![1];

      if (listItems.length && listItems[0].ordered !== ordered) {
        flushList();
      }

      listItems.push({ text, ordered });
      return;
    }

    flushList();

    if (trimmed.startsWith("### ")) {
      flushParagraph();
      blocks.push(
        <h4 key={`h-${blocks.length}`} className="mb-2 mt-4 font-bold text-white">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith("## ")) {
      flushParagraph();
      blocks.push(
        <h3 key={`h-${blocks.length}`} className="mb-2 mt-4 font-bold text-white">
          {renderInline(trimmed.slice(3))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith("# ")) {
      flushParagraph();
      blocks.push(
        <h2 key={`h-${blocks.length}`} className="mb-2 mt-4 text-lg font-bold text-white">
          {renderInline(trimmed.slice(2))}
        </h2>
      );
      return;
    }

    paragraph.push(trimmed);
  });

  flushParagraph();
  flushList();

  return (
    <div className="whitespace-pre-wrap break-words text-sm leading-7 text-neutral-200">
      {blocks}
    </div>
  );
}

export default function Assistant() {
  const router = useRouter();

  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const conversationRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const container = conversationRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, loading, pendingAction]);

  const handleSend = async (customPrompt?: string) => {
    const message = (customPrompt ?? prompt).trim();

    if (!message || loading || pendingAction) return;

    const updatedMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: message },
    ];

    setMessages(updatedMessages);
    setPrompt("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/assistant/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: messages,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "The assistant request failed.");
      }

      if (data.pending_action) {
        setPendingAction(data.pending_action);
      }

      setMessages([
        ...updatedMessages,
        {
          role: "model",
          content: data.message || "I couldn't generate a response.",
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
      textareaRef.current?.focus();
    }
  };

  const handleApproval = async (approved: boolean) => {
    if (!pendingAction || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/assistant/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_id: pendingAction.action_id,
          approved,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Action could not be processed.");
      }
setMessages((current) => [
  ...current,
  {
    role: "model",
    content: data.message || "The workflow has been updated.",
  },
]);

if (data.pending_action) {
  setPendingAction(data.pending_action);
} else {
  setPendingAction(null);
}
    

} catch (err) {
      setError(
        err instanceof Error ? err.message : "Action failed."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const formatArguments = (args: Record<string, unknown>) => {
    return Object.entries(args)
      .map(([key, value]) => {
        const formatted =
          typeof value === "string"
            ? value
            : JSON.stringify(value, null, 2);

        return `${key}: ${formatted}`;
      })
      .join("\n\n");
  };

  const clearConversation = () => {
    if (pendingAction || loading || actionLoading) return;

    setMessages([]);
    setError("");
    setPrompt("");
  };

  const isConversationStarted = messages.length > 0;

  return (
    <main className="sp-assistant-page flex h-[100dvh] flex-col overflow-hidden bg-[#0B0B0B] text-[#F2F0ED]">

      {/* FIXED HEADER */}
      <header className="z-20 flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0B0B0B] px-5 sm:px-9">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#171717] text-neutral-400 transition hover:border-[#FF641F]/40 hover:text-[#FF8547]"
          >
            â†
          </button>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-600">
              SocialPilot / Workspace
            </p>
            <h1 className="mt-1 text-sm font-semibold">AI Assistant</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isConversationStarted && (
            <button
              onClick={clearConversation}
              disabled={!!pendingAction || loading || actionLoading}
              className="hidden rounded-lg border border-white/[0.08] px-3 py-2 text-[10px] font-semibold text-neutral-500 transition hover:border-[#FF641F]/30 hover:text-[#FF8547] disabled:opacity-30 sm:block"
            >
              Clear chat
            </button>
          )}

          <div className="flex items-center gap-2 rounded-full border border-[#FF641F]/20 bg-[#FF641F]/[0.06] px-3 py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF641F]" />
            <span className="text-[10px] font-medium text-neutral-300">
              MCP workspace
            </span>
          </div>
        </div>
      </header>

      {/* SCROLLABLE CHAT AREA */}
      <div
        ref={conversationRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex min-h-full w-full max-w-[1050px] flex-col px-5 sm:px-9">

          {/* EMPTY STATE */}
          {!isConversationStarted && (
            <div className="flex flex-1 flex-col justify-center py-10">

              <section className="relative overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#151515] p-7 sm:p-10">
                <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-[#FF641F]/10 blur-[100px]" />

                <div className="relative z-10 max-w-3xl">
                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#FF641F]/20 bg-[#FF641F]/[0.07] px-3 py-1.5">
                    <span className="text-[#FF641F]">âœ³</span>
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#FF8547]">
                      SocialPilot intelligence
                    </span>
                  </div>

                  <p className="text-sm text-neutral-500">
                    Your ideas. Your instructions. Your platforms.
                  </p>

                  <h2 className="mt-3 text-4xl font-black leading-[1.08] tracking-[-0.05em] sm:text-6xl">
                    What are we
                    <br />
                    <span className="text-[#FF641F]">working on today?</span>
                  </h2>

                  <p className="mt-5 max-w-lg text-sm leading-7 text-neutral-500">
                    Give SocialPilot a task in plain language. Prepare content,
                    manage your social platforms and streamline your publishing
                    workflow from one place.
                  </p>
                </div>

                <div className="pointer-events-none absolute bottom-7 right-9 hidden text-[100px] font-black leading-none text-[#FF641F]/[0.06] sm:block">
                  AI
                </div>
              </section>

              {/* QUICK COMMANDS */}
              <section className="mt-9">
                <div className="mb-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF641F]">
                    Quick commands
                  </p>
                  <h2 className="mt-2 text-xl font-bold">
                    What would you like to do?
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {suggestions.map((item) => (
                    <button
                      key={item.number}
                      onClick={() => {
                        setPrompt(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      disabled={loading || !!pendingAction}
                      className="group rounded-2xl border border-white/[0.07] bg-[#171717] p-5 text-left transition duration-200 hover:-translate-y-1 hover:border-[#FF641F]/40 hover:bg-[#1B1714] disabled:opacity-40"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold tracking-widest text-neutral-600">
                          {item.number}
                        </span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF641F]/10 text-lg text-[#FF641F] transition group-hover:bg-[#FF641F] group-hover:text-black">
                          {item.icon}
                        </span>
                      </div>

                      <h3 className="mt-5 text-sm font-bold text-neutral-200">
                        {item.title}
                      </h3>

                      <p className="mt-2 text-xs leading-6 text-neutral-500">
                        {item.description}
                      </p>

                      <p className="mt-5 text-[10px] font-bold uppercase tracking-widest text-[#FF8547]">
                        Use this command â†’
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              {/* CONNECTED PLATFORMS */}
              <section className="mt-8">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-600">
                  Configured platforms
                </p>

                <div className="flex flex-wrap gap-2">
                  {platforms.map((platform) => (
                    <div
                      key={platform.name}
                      className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#171717] px-4 py-3"
                    >
                      <span className="font-bold text-[#FF8547]">
                        {platform.initials}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {platform.name}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ACTIVE CONVERSATION */}
          {isConversationStarted && (
            <div className="flex flex-col gap-6 py-8 sm:py-10">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF641F]">
                    Workspace / Chat
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {messages.length} messages in this conversation
                  </p>
                </div>

                <button
                  onClick={clearConversation}
                  disabled={!!pendingAction || loading || actionLoading}
                  className="text-[10px] font-semibold text-neutral-500 transition hover:text-[#FF8547] disabled:opacity-30 sm:hidden"
                >
                  Clear chat
                </button>
              </div>

              {messages.map((message, index) => (
                <div
                  key={`${index}-${message.role}`}
                  className={`flex ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`w-fit max-w-[95%] rounded-2xl border p-5 sm:max-w-[85%] ${
                      message.role === "user"
                        ? "border-[#FF641F]/20 bg-[#FF641F]/[0.08]"
                        : "border-white/[0.08] bg-[#171717]"
                    }`}
                  >
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#FF8547]">
                      {message.role === "user" ? "You" : "SocialPilot AI"}
                    </p>

                    <MessageContent content={message.content} />
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-white/[0.08] bg-[#171717] px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF641F]" />
                      <span className="text-sm text-neutral-400">
                        SocialPilot AI is thinking...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* APPROVAL CARD */}
              {pendingAction && (
                <div className="rounded-2xl border border-[#FF641F]/30 bg-[#1A1714] p-5 sm:p-6">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF641F]/10 text-[#FF8547]">
                      !
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Approval required
                      </p>
                      <p className="text-[10px] text-neutral-500">
                        Review this action before execution.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/30 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#FF8547]">
                      Requested operation
                    </p>
                    <p className="mt-2 break-all text-sm font-semibold text-neutral-200">
                      {pendingAction.tool}
                    </p>

                    <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                      Arguments
                    </p>
                    <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs leading-6 text-neutral-400">
                      {formatArguments(pendingAction.arguments)}
                    </pre>
                  </div>

                  <p className="mt-4 text-xs leading-6 text-neutral-400">
                    Approving will execute this operation on your connected
                    account. Review the details carefully.
                  </p>

                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <button
                      onClick={() => handleApproval(true)}
                      disabled={actionLoading}
                      className="rounded-xl bg-[#FF641F] px-6 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547] disabled:opacity-50"
                    >
                      {actionLoading ? "Processing..." : "Approve and execute"}
                    </button>

                    <button
                      onClick={() => handleApproval(false)}
                      disabled={actionLoading}
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3 text-xs font-bold text-neutral-300 transition hover:bg-white/[0.08] disabled:opacity-50"
                    >
                      Cancel action
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-sm text-red-300">
              {error}
            </div>
          )}
        </div>
      </div>

      {/* FIXED BOTTOM COMPOSER */}
      <footer className="z-20 shrink-0 border-t border-white/[0.08] bg-[#101010]/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-4 backdrop-blur-xl sm:px-9 html-light:!bg-[#E8EEF9] sm:px-9">
        <div className="mx-auto max-w-[1050px]">
          <div className="overflow-hidden rounded-2xl border border-white/20 bg-[#191919] shadow-[0_8px_30px_rgba(0,0,0,0.15)] transition focus-within:border-[#FF641F]/70 focus-within:shadow-[0_0_0_3px_rgba(255,100,31,0.12)]">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Message SocialPilot AI..."
              rows={2}
              disabled={loading || !!pendingAction}
              className="max-h-36 min-h-[76px] w-full resize-y bg-transparent px-5 py-5 text-sm leading-6 text-[#F2F0ED] outline-none placeholder:text-neutral-500 disabled:opacity-50"
            />

            <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-neutral-500">
                  SocialPilot Intelligence
                </p>
                <p className="mt-1 hidden text-[10px] text-neutral-700 sm:block">
                  Enter to send Â· Shift + Enter for a new line
                </p>
              </div>

              <button
                onClick={() => handleSend()}
                disabled={!prompt.trim() || loading || !!pendingAction}
                className="flex shrink-0 items-center justify-center gap-3 rounded-xl bg-[#FF641F] px-5 py-3 text-xs font-bold text-black transition hover:bg-[#FF8547] disabled:cursor-not-allowed disabled:opacity-30"
              >
                {loading ? "Thinking..." : "Send"}
                <span className="text-base">â†—</span>
              </button>
            </div>
          </div>

          <p className="mt-2 text-center text-[9px] text-neutral-700">
            AI responses can make mistakes. Review actions before approving.
          </p>
        </div>
      </footer>
    </main>
  );
}

