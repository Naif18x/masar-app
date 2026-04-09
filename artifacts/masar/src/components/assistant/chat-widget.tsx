import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bot, X, Send, Loader2, ChevronDown, Sparkles, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
  toolCalls?: { name: string; result: string }[];
}

const TOOL_LABELS: Record<string, string> = {
  create_project: "إنشاء مشروع",
  create_task: "إنشاء مهمة",
  add_user: "إضافة مستخدم",
  create_team: "إنشاء فريق",
  update_task_status: "تحديث حالة مهمة",
  update_project_progress: "تحديث تقدم مشروع",
  list_projects: "جلب المشاريع",
  list_tasks: "جلب المهام",
  list_users: "جلب المستخدمين",
};

const SUGGESTIONS = [
  "أضف مشروعاً جديداً باسم تطوير الموقع",
  "أظهر لي قائمة المشاريع",
  "ما هي المهام المتأخرة؟",
  "أضف مهمة مراجعة الكود للمشروع الأول",
];

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "مرحباً! أنا مساعد MASAR الذكي. يمكنني مساعدتك في إدارة المشاريع والمهام والفرق. ماذا تريد؟",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text?: string) => {
    const content = text ?? input.trim();
    if (!content || loading) return;
    setInput("");

    const userMsg: Message = { role: "user", content };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setLoading(true);

    const assistantMsg: Message = { role: "assistant", content: "", toolCalls: [] };
    setMessages([...newMessages, assistantMsg]);

    try {
      const res = await fetch(`${BASE_URL}/api/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error("No stream");

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          const json = JSON.parse(line.slice(6)) as {
            content?: string;
            toolCall?: string;
            result?: string;
            done?: boolean;
            error?: string;
          };

          if (json.error) {
            assistantMsg.content = json.error;
          } else if (json.toolCall && json.result) {
            assistantMsg.toolCalls = [
              ...(assistantMsg.toolCalls ?? []),
              { name: json.toolCall, result: json.result },
            ];
          } else if (json.content) {
            assistantMsg.content += json.content;
          }

          setMessages([...newMessages, { ...assistantMsg }]);
        }
      }
    } catch {
      assistantMsg.content = "حدث خطأ في الاتصال. حاول مرة أخرى.";
      setMessages([...newMessages, { ...assistantMsg }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3" dir="ltr">
      {open && (
        <Card className="w-[360px] sm:w-[420px] h-[560px] flex flex-col shadow-2xl border-border overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-sidebar text-sidebar-foreground flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                <Bot className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">مساعد MASAR</p>
                <p className="text-xs text-sidebar-foreground/60 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
                  متصل
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-white/10" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.map((msg, i) => (
                <div key={i} className={cn("flex gap-2", msg.role === "user" ? "flex-row-reverse" : "flex-row")}>
                  {msg.role === "assistant" && (
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                    </div>
                  )}
                  <div className={cn("max-w-[80%] space-y-2", msg.role === "user" ? "items-end" : "items-start")}>
                    {/* Tool calls */}
                    {msg.toolCalls && msg.toolCalls.length > 0 && (
                      <div className="space-y-1">
                        {msg.toolCalls.map((tc, j) => (
                          <div key={j} className="flex items-start gap-1.5 bg-muted/80 rounded-lg px-2.5 py-1.5 text-xs">
                            <Wrench className="h-3 w-3 text-primary mt-0.5 flex-shrink-0" />
                            <div>
                              <span className="font-medium text-muted-foreground">{TOOL_LABELS[tc.name] ?? tc.name}: </span>
                              <span className="text-foreground">{tc.result}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Message bubble */}
                    {msg.content && (
                      <div className={cn(
                        "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground rounded-tl-sm"
                          : "bg-muted text-foreground rounded-tr-sm"
                      )}>
                        {msg.content}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Loading indicator */}
              {loading && messages[messages.length - 1]?.role === "assistant" && !messages[messages.length - 1]?.content && !messages[messages.length - 1]?.toolCalls?.length && (
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div className="bg-muted rounded-2xl rounded-tr-sm px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>

          {/* Suggestions (shown only at start) */}
          {messages.length === 1 && (
            <div className="px-3 pb-2 flex flex-wrap gap-1.5 flex-shrink-0">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(s)}
                  className="text-xs bg-muted hover:bg-primary/10 hover:text-primary text-muted-foreground px-2.5 py-1 rounded-full transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t border-border flex-shrink-0">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                placeholder="اكتب أمرك..."
                disabled={loading}
                className="flex-1 text-sm h-9"
              />
              <Button size="icon" className="h-9 w-9 flex-shrink-0" onClick={() => sendMessage()} disabled={loading || !input.trim()}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-200",
          open
            ? "bg-sidebar text-sidebar-foreground rotate-0"
            : "bg-primary text-primary-foreground hover:scale-110"
        )}
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <Bot className="h-6 w-6" />}
      </button>
    </div>
  );
}
