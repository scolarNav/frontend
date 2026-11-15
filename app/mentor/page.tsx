"use client";

import { hasAiAccess } from "@/lib/plan";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import UpgradePrompt from "@/components/UpgradePrompt";
import { Alert } from "@/components/ui/States";
import { Bot, Check, SendHorizontal, Share } from "lucide-react";
import { SkeletonPage } from "@/components/ui/Skeleton";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const HISTORY_WINDOW = 10; // messages sent to backend for context

const STARTER_QUESTIONS = [
  "Can I apply with a 3.2 GPA?",
  "Which scholarships fit my profile?",
  "What IELTS score do I need for UK universities?",
  "How do I write a strong motivation letter?",
  "What's the realistic timeline if I want to start in September 2026?",
  "How does the Chevening scholarship work?",
];

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function MentorPage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  // Messages sent this period, counted here as they go so the number stays current without a reload.
  const [sentHere, setSentHere] = useState(0);
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const isPro = hasAiAccess(user);
  const allowance = user?.entitlements?.mentorAllowance ?? 0;
  const used = (user?.entitlements?.mentorUsed ?? 0) + sentHere;
  const left = Math.max(0, allowance - used);

  // Mentor is in every paid plan, with a message allowance. Others see the upgrade prompt instead of the composer.
  const hitLimit = !isPro;
  const outOfMessages = isPro && allowance > 0 && left === 0;

  async function sendMessage(text: string) {
    if (!text.trim() || streaming || hitLimit) return;

    const userMsg: Message = { role: "user", content: text.trim() };
    // Capture history before adding the new user message
    const historySnapshot = messages.slice(-HISTORY_WINDOW);

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);
    setError(null);

    setSentHere((n) => n + 1);
    const assistantMsg: Message = { role: "assistant", content: "" };
    setMessages((prev) => [...prev, assistantMsg]);

    try {
      const token = localStorage.getItem("ScolarNav_token");
      const res = await fetch(`${API_BASE}/mentor/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text.trim(), history: historySnapshot }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const errMsg: string = data?.error || "Request failed.";
        if (errMsg.includes("UPGRADE_REQUIRED:mentor")) {
          setMessages((prev) => prev.slice(0, -2));
          setStreaming(false);
          setError("Mentor is included in every paid plan. See the plans to start.");
          return;
        }
        if (data?.code === "PLAN_MENTOR_LIMIT" || data?.code === "PLAN_ALLOWANCE_USED" || data?.code === "PLAN_DAILY_LIMIT") {
          setMessages((prev) => prev.slice(0, -2));
          setStreaming(false);
          setError(errMsg);
          refreshUser().catch(() => {});
          return;
        }
        throw new Error(errMsg);
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.type === "chunk") {
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  content: updated[updated.length - 1].content + parsed.text,
                };
                return updated;
              });
            }
          } catch { }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  if (authLoading) return <SkeletonPage variant="list" />;
  if (!user) return null;

  const lastIsEmptyAssistant =
    streaming && messages.length > 0 && messages[messages.length - 1].role === "assistant" && messages[messages.length - 1].content === "";

  return (
    <div className="flex min-h-dvh flex-col bg-lilac px-4 pt-10 sm:px-8 sm:pt-16 lg:min-h-screen">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        <header className="font-hero">
          <p className="text-base text-ink-soft">Mentor</p>
          <h1 className="mt-1 text-4xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">Ask your mentor</h1>
          <p className="mt-4 text-sm text-ink-soft sm:text-base">
            Specific answers to your scholarship questions, based on your actual profile.
            {!user.cvData && (
              <>
                {" "}
                <Link href="/cv" className="font-semibold text-plum underline-offset-2 hover:underline">Upload your CV</Link> for answers tailored to you.
              </>
            )}
          </p>
        </header>

        {/* Conversation: pinned to the bottom like a chat, newest last */}
        <div className="flex flex-1 flex-col justify-end gap-6 py-8" aria-live="polite" aria-label="Conversation">
          {messages.length === 0 && !hitLimit && (
            <section aria-labelledby="starters-heading">
              <h2 id="starters-heading" className="mb-3 font-hero text-base font-semibold text-ink">Try asking</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {STARTER_QUESTIONS.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={hitLimit}
                      className="min-h-touch w-full rounded-2xl bg-white px-5 py-3.5 text-left text-sm text-ink-soft transition-shadow hover:ring-1 hover:ring-rule-strong disabled:opacity-50"
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {messages.map((msg, i) => {
            const mine = msg.role === "user";
            const isLast = i === messages.length - 1;
            const pending = lastIsEmptyAssistant && isLast;
            const done = !(streaming && isLast);
            return (
              <div key={i} className={`flex items-end gap-3 ${mine ? "flex-row-reverse" : ""}`}>
                {mine ? <UserAvatar name={user.fullName} photoUrl={user.photoUrl} /> : <MentorAvatar />}
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl bg-white px-5 py-4 text-base leading-relaxed text-ink shadow-raised sm:max-w-[75%] sm:px-7 sm:py-5 ${
                    mine ? "border-r-4 border-brand" : "border-l-4 border-plum"
                  }`}
                >
                  <span className="sr-only">{mine ? "You: " : "Mentor: "}</span>
                  {pending ? (
                    <span className="flex items-center gap-1.5 py-1" role="status" aria-label="Mentor is typing">
                      <span className="h-2 w-2 animate-soft-pulse rounded-full bg-slate" />
                      <span className="h-2 w-2 animate-soft-pulse rounded-full bg-slate" style={{ animationDelay: "200ms" }} />
                      <span className="h-2 w-2 animate-soft-pulse rounded-full bg-slate" style={{ animationDelay: "400ms" }} />
                    </span>
                  ) : (
                    msg.content
                  )}
                </div>
                {done && msg.content && <ShareButton text={msg.content} />}
              </div>
            );
          })}

          {error && (
            <Alert variant="danger">
              {error}{" "}
              {/plan|Max|Plus/.test(error) && <Link href="/billing" className="font-semibold underline">Go to Plan and billing</Link>}
            </Alert>
          )}

          {hitLimit && <UpgradePrompt feature="mentor" />}

          {outOfMessages && !error && (
            <Alert variant="info">
              You&apos;ve used all {allowance} Mentor messages for this month.{" "}
              {user?.entitlements?.periodEnd && `They reset on ${new Date(user.entitlements.periodEnd).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}. `}
              <Link href="/billing" className="font-semibold underline">See plans</Link>
            </Alert>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        {!hitLimit && !outOfMessages && (
          <div className="sticky bottom-0 bg-lilac pb-6 pt-2">
            <div className="flex items-end gap-2 rounded-2xl border-x-2 border-brand bg-white py-2 pl-5 pr-2 shadow-raised transition-shadow focus-within:ring-2 focus-within:ring-plum">
              <label htmlFor="mentor-input" className="sr-only">Your question</label>
              <textarea
                id="mentor-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a new message here"
                aria-describedby="mentor-input-help"
                rows={1}
                disabled={streaming}
                className="max-h-40 min-h-touch flex-1 resize-none bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-slate disabled:opacity-60 sm:text-lg"
              />
              <button
                type="button"
                onClick={() => sendMessage(input)}
                disabled={streaming || !input.trim()}
                aria-busy={streaming}
                aria-label={streaming ? "Mentor is replying" : "Send message"}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-lilac hover:text-plum disabled:opacity-40"
              >
                <SendHorizontal size={26} aria-hidden="true" />
              </button>
            </div>
            <p id="mentor-input-help" className="mt-2 text-xs text-slate">
              Enter to send, Shift+Enter for a new line. Always verify deadlines on official scholarship websites.
              {allowance > 0 && ` ${left} of ${allowance} messages left this month.`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function UserAvatar({ name, photoUrl }: { name: string; photoUrl?: string }) {
  return photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photoUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ok text-xs font-bold text-white">
      {initials(name)}
    </span>
  );
}

function MentorAvatar() {
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum text-white">
      <Bot size={20} />
    </span>
  );
}

/** Shares a message (phone share sheet) or copies it (desktop), with a short confirmation. */
function ShareButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (typeof navigator !== "undefined" && navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* share sheet closed or clipboard blocked: nothing to do */
    }
  }
  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? "Copied" : "Share or copy this message"}
      title={copied ? "Copied" : "Share or copy"}
      className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-white hover:text-plum"
    >
      {copied ? <Check size={18} className="text-ok" aria-hidden="true" /> : <Share size={18} aria-hidden="true" />}
    </button>
  );
}
