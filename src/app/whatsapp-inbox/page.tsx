"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import {
  ErrorBanner,
  FormField,
  PageHeader,
  StatusBadge,
} from "@/components/ui";

interface ConversationRow {
  id: string;
  whatsapp_number: string;
  display_name: string | null;
  last_message_preview: string | null;
  last_direction: string | null;
  message_count: number;
}

interface WhatsAppMessage {
  id: string;
  direction: "inbound" | "outbound";
  message_type: string;
  text_body: string | null;
  status: string;
  created_at: string;
}

export default function WhatsAppInboxPage() {
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [selectedConversation, setSelectedConversation] = useState<ConversationRow | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages?limit=100`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load messages");
      const data = (await res.json()) as { messages?: WhatsAppMessage[] };
      setMessages(data.messages || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load messages");
    }
  }, []);

  const loadConversations = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/conversations?limit=50", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load conversations");
      const data = (await res.json()) as { conversations?: ConversationRow[] };
      setConversations(data.conversations || []);
      if (!selectedConversationId && data.conversations?.[0]) {
        setSelectedConversationId(data.conversations[0].id);
        setSelectedConversation(data.conversations[0]);
        void loadMessages(data.conversations[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setIsLoading(false);
    }
  }, [selectedConversationId, loadMessages]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedConversationId) {
      void loadMessages(selectedConversationId);
    }
  }, [selectedConversationId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSelectConversation(conv: ConversationRow) {
    setSelectedConversationId(conv.id);
    setSelectedConversation(conv);
    setError(null);
    setBanner(null);
  }

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!replyBody.trim() || !selectedConversationId) return;
    setError(null);
    setIsSending(true);

    try {
      const res = await fetch("/api/messages/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedConversationId,
          to: selectedConversation?.whatsapp_number || "",
          body: replyBody.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to send reply");

      setReplyBody("");
      setBanner("Reply sent.");
      setTimeout(() => setBanner(null), 3000);
      void loadMessages(selectedConversationId);
      void loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Communication"
          title="WhatsApp"
          titleAccent="Inbox"
          description="View and reply to two-way WhatsApp conversations. Inbound messages arrive through the Meta webhook; replies send through the WhatsApp Cloud API."
        />

        {banner && (
          <div
            className="rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: "var(--color-success-bg)",
              borderColor: "var(--color-success-border)",
              color: "var(--color-success-text)",
            }}
          >
            {banner}
          </div>
        )}

        {error && <ErrorBanner message={error} onRetry={() => void loadConversations()} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Conversation list */}
          <section
            className="lg:col-span-4 eco-card overflow-hidden flex flex-col h-[600px]"
          >
            <div className="p-4 border-b" style={{ borderColor: "var(--color-border)" }}>
              <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
                Conversations
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto border-b" style={{ borderColor: "var(--color-border)" }}>
              {isLoading ? (
                <div className="p-4 text-xs" style={{ color: "var(--color-text-muted)" }}>
                  Loading conversations…
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center" style={{ color: "var(--color-text-muted)" }}>
                  <p>No conversations yet.</p>
                  <p className="text-[11px]">
                    Inbound WhatsApp messages appear here when received through
                    the Meta webhook.
                  </p>
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--color-border)" }}>
                  {conversations.map((c) => {
                    const isActive = c.id === selectedConversationId;
                    return (
                      <button
                        key={c.id}
                        onClick={() => void handleSelectConversation(c)}
                        className={`w-full px-4 py-3.5 text-left transition-colors ${
                          isActive
                            ? "bg-[var(--color-primary-tint)]"
                            : "hover:bg-[var(--color-surface-hover)]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[var(--color-primary-tint)] flex items-center justify-center text-[var(--color-primary-soft)] text-xs font-bold">
                            {(c.display_name || c.whatsapp_number).charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate">{c.display_name || c.whatsapp_number}</p>
                            <p className="text-[11px] truncate" style={{ color: "var(--color-text-muted)" }}>
                              {c.whatsapp_number}
                            </p>
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                            {c.message_count}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Message thread */}
          <section className="lg:col-span-8 eco-card overflow-hidden flex flex-col h-[600px]">
            <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border)" }}>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
                  Conversation
                </h2>
                <p className="text-xs font-medium">
                  {selectedConversation?.display_name || selectedConversation?.whatsapp_number || "Select a conversation"}
                </p>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  {selectedConversation?.whatsapp_number || ""}
                </p>
              </div>
              {selectedConversation && (
                <StatusBadge
                  label={`Messages: ${selectedConversation.message_count}`}
                  tone="neutral"
                  withDot
                />
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center" style={{ color: "var(--color-text-muted)" }}>
                  <p>No messages yet.</p>
                  {selectedConversation && (
                    <p className="text-[11px] mt-1">Send a reply to start the conversation.</p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${
                        m.direction === "outbound" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                          m.direction === "outbound"
                            ? "bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)] rounded-tr-none ml-auto"
                            : "bg-[var(--color-surface-elevated)] text-[var(--color-text)] rounded-tl-none"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.text_body || ""}</p>
                        <p className="text-[10px] mt-1" style={{ opacity: 0.6 }}>
                          {m.direction === "outbound" ? "Outbound" : "Inbound"} •{" "}
                          {new Date(m.created_at).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {m.status && m.direction === "outbound" ? ` • ${m.status}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Reply composer */}
            <div className="p-4 border-t" style={{ borderColor: "var(--color-border)" }}>
              <form onSubmit={handleSendReply} className="flex gap-2">
                <FormField
                  id="reply-body"
                  label="Reply"
                  required
                  helperText={!selectedConversation ? "Select a conversation first." : ""}
                >
                  <textarea
                    id="reply-body"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    rows={2}
                    className="eco-input w-full px-3 py-2.5 text-sm resize-none"
                    placeholder="Type your reply…"
                    disabled={!selectedConversation || isSending}
                  />
                </FormField>
                <button
                  type="submit"
                  disabled={isSending || !replyBody.trim() || !selectedConversation}
                  className="eco-btn-primary px-5 py-2.5 text-sm"
                >
                  {isSending ? "Sending…" : "Send"}
                </button>
              </form>
              {!selectedConversation && (
                <p className="text-[11px] mt-2" style={{ color: "var(--color-text-muted)" }}>
                  Select a conversation from the list to send a reply.
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </RoleNavBar>
  );
}
