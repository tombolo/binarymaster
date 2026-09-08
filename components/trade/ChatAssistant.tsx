"use client";

import { useEffect, useRef, useState } from "react";
import type { DigitStat } from "@/lib/deriv/digits";
import { getLastDigit } from "@/lib/deriv/digits";
import { BRAND_NAME } from "@/lib/brand";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: number;
};

type ChatAssistantProps = {
  open: boolean;
  onClose: () => void;
  theme: "dark" | "light";
  displayName: string;
  price: number;
  lastDigit: number;
  digitStats: DigitStat[];
};

const QUICK_PROMPTS = [
  "Which digit is hottest?",
  "Should I trade Even or Odd?",
  "Explain the last 1000 ticks",
  "What's my best stake size?",
];

function buildAssistantReply(
  question: string,
  ctx: {
    displayName: string;
    price: number;
    lastDigit: number;
    digitStats: DigitStat[];
  },
): string {
  const q = question.toLowerCase();
  const hot = ctx.digitStats.reduce((best, d) => (d.pct > best.pct ? d : best), ctx.digitStats[0]);
  const cold = ctx.digitStats.reduce((best, d) => (d.pct < best.pct ? d : best), ctx.digitStats[0]);
  const evenPct = ctx.digitStats.filter((d) => d.n % 2 === 0).reduce((s, d) => s + d.pct, 0);
  const oddPct = 100 - evenPct;

  if (q.includes("even") || q.includes("odd")) {
    const lean = evenPct >= oddPct ? "Even" : "Odd";
    return `On ${ctx.displayName}, the last 1000 ticks lean ${lean} (${evenPct.toFixed(1)}% even vs ${oddPct.toFixed(1)}% odd). The live last digit is ${ctx.lastDigit}. Consider ${lean} if you follow frequency, but each tick is independent — size your stake conservatively.`;
  }

  if (q.includes("hottest") || q.includes("hot") || q.includes("digit")) {
    return `Digit ${hot.n} leads at ${hot.pct.toFixed(1)}% over the last 1000 ticks. Coldest is ${cold.n} at ${cold.pct.toFixed(1)}%. Current price ${ctx.price.toFixed(2)} ends in ${ctx.lastDigit}.`;
  }

  if (q.includes("1000") || q.includes("explain") || q.includes("pattern")) {
    const summary = ctx.digitStats.map((d) => `${d.n}:${d.pct.toFixed(1)}%`).join(" · ");
    return `Last 1000 ticks on ${ctx.displayName}: ${summary}. Frequency clusters are normal on volatility indices — use them for context, not certainty.`;
  }

  if (q.includes("stake") || q.includes("size")) {
    return `Start with 1–2% of balance per trade. With a $100 demo balance, that's $1–$2 stakes. Raise only after consistent results. Set stop loss equal to stake and target profit around 95% of stake on Even/Odd contracts.`;
  }

  return `I'm tracking ${ctx.displayName} at ${ctx.price.toFixed(2)} (last digit ${ctx.lastDigit}). Hot digit: ${hot.n} (${hot.pct.toFixed(1)}%). Ask about Even/Odd bias, digit heat, or stake sizing.`;
}

export function ChatAssistant({
  open,
  onClose,
  theme,
  displayName,
  price,
  lastDigit,
  digitStats,
}: ChatAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Hey — I'm your ${BRAND_NAME} assistant. I read live digit stats and market context to help you trade smarter. Try a quick prompt below or ask anything.`,
      time: Date.now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, typing]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed,
      time: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);

    window.setTimeout(() => {
      const reply = buildAssistantReply(trimmed, {
        displayName,
        price,
        lastDigit,
        digitStats,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: reply,
          time: Date.now(),
        },
      ]);
      setTyping(false);
    }, 700 + Math.random() * 500);
  };

  if (!open) return null;

  return (
    <aside className={`dash-chat dash-chat--${theme}`} aria-label="Trading assistant chat">
      <div className="dash-chat-glow" aria-hidden />
      <header className="dash-chat-head">
        <div className="dash-chat-head-info">
          <span className="dash-chat-avatar" aria-hidden>
            ✦
          </span>
          <div>
            <strong>{BRAND_NAME} AI</strong>
            <span className="dash-chat-status">
              <span className="dash-chat-status-dot" />
              Live · {displayName}
            </span>
          </div>
        </div>
        <button type="button" className="dash-chat-close" aria-label="Close chat" onClick={onClose}>
          ×
        </button>
      </header>

      <div className="dash-chat-prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button key={prompt} type="button" className="dash-chat-prompt" onClick={() => sendMessage(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <div className="dash-chat-messages" ref={scrollRef}>
        {messages.map((msg) => (
          <div key={msg.id} className={`dash-chat-msg dash-chat-msg--${msg.role}`}>
            {msg.role === "assistant" && (
              <span className="dash-chat-msg-avatar" aria-hidden>
                ✦
              </span>
            )}
            <div className="dash-chat-bubble">
              <p>{msg.text}</p>
              <time dateTime={new Date(msg.time).toISOString()}>
                {new Date(msg.time).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
          </div>
        ))}
        {typing && (
          <div className="dash-chat-msg dash-chat-msg--assistant">
            <span className="dash-chat-msg-avatar" aria-hidden>
              ✦
            </span>
            <div className="dash-chat-bubble dash-chat-bubble--typing">
              <span className="dash-chat-typing">
                <span />
                <span />
                <span />
              </span>
            </div>
          </div>
        )}
      </div>

      <form
        className="dash-chat-compose"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about digits, Even/Odd, stake size…"
          aria-label="Chat message"
        />
        <button type="submit" className="dash-chat-send" disabled={!input.trim() || typing}>
          Send
        </button>
      </form>
    </aside>
  );
}
