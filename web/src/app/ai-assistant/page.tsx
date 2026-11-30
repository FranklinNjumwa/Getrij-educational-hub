"use client";
import { useState, useRef, useEffect } from "react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type Subject = {
  name: string;
  emoji: string;
  color: string;
  prompts: string[];
};

const subjects: Subject[] = [
  {
    name: "Mathematics",
    emoji: "📐",
    color: "from-blue-500 to-cyan-500",
    prompts: [
      "Explain quadratic equations with examples",
      "How do I solve simultaneous equations?",
      "What is differentiation in calculus?",
      "Help me understand probability",
    ],
  },
  {
    name: "English",
    emoji: "📝",
    color: "from-emerald-500 to-teal-500",
    prompts: [
      "How do I write a good essay?",
      "Explain the use of tenses",
      "What are literary devices?",
      "Help me with comprehension skills",
    ],
  },
  {
    name: "Physics",
    emoji: "⚡",
    color: "from-yellow-500 to-orange-500",
    prompts: [
      "Explain Newton's laws of motion",
      "What is Ohm's law?",
      "How does refraction work?",
      "Help me understand waves",
    ],
  },
  {
    name: "Chemistry",
    emoji: "🧪",
    color: "from-purple-500 to-pink-500",
    prompts: [
      "Explain the periodic table",
      "What are covalent bonds?",
      "How do acids and bases work?",
      "Help me balance equations",
    ],
  },
  {
    name: "Biology",
    emoji: "🧬",
    color: "from-green-500 to-emerald-500",
    prompts: [
      "Explain photosynthesis",
      "How does the heart work?",
      "What is DNA replication?",
      "Help me understand ecosystems",
    ],
  },
  {
    name: "History",
    emoji: "🏛️",
    color: "from-amber-500 to-yellow-500",
    prompts: [
      "Explain Kenya's independence struggle",
      "What caused World War 1?",
      "Tell me about the Cold War",
      "Explain colonialism in Africa",
    ],
  },
];

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3 bg-white/10 rounded-2xl rounded-bl-none w-fit">
      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></div>
      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></div>
      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></div>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} mb-4`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
        isUser ? "bg-blue-600 text-white" : "bg-gradient-to-br from-yellow-400 to-orange-500 text-gray-900"
      }`}>
        {isUser ? "U" : "G"}
      </div>
      <div className={`max-w-[75%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? "bg-blue-600 text-white rounded-br-none"
            : "bg-white/10 text-white rounded-bl-none border border-white/10"
        }`}>
          {message.content.split("\n").map((line, i) => (
            <span key={i}>
              {line}
              {i < message.content.split("\n").length - 1 && <br />}
            </span>
          ))}
        </div>
        <span className="text-white/30 text-xs px-1">
          {message.timestamp.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
    </div>
  );
}

export default function AIStudyAssistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Habari! 👋 I'm Getrij AI, your personal study assistant!\n\nI can help you understand any subject in the Kenyan curriculum — from Mathematics and Sciences to History and English.\n\nWhat would you like to study today? You can pick a subject below or just ask me anything!",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [showSubjects, setShowSubjects] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (content: string) => {
    if (!content.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: content.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);
    setShowSubjects(false);

    try {
      // Build conversation history (exclude the welcome message id but keep its content)
      const conversationHistory = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Call our internal Next.js API route — API key stays on the server
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversationHistory }),
      });

      const data = await response.json();

      const assistantContent =
        response.ok
          ? data.content
          : data.error || "Sorry, I could not get a response. Please try again.";

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: assistantContent,
          timestamp: new Date(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "Samahani! I'm having trouble connecting right now. Please check your internet connection and try again.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleSubjectSelect = (subject: Subject) => {
    setSelectedSubject(subject);
    setShowSubjects(false);
    sendMessage(
      `I want to study ${subject.name}. Can you give me a quick overview of what topics are important for Kenyan students?`
    );
  };

  const clearChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Habari! 👋 I'm Getrij AI, your personal study assistant!\n\nI can help you understand any subject in the Kenyan curriculum — from Mathematics and Sciences to History and English.\n\nWhat would you like to study today? You can pick a subject below or just ask me anything!",
        timestamp: new Date(),
      },
    ]);
    setSelectedSubject(null);
    setShowSubjects(true);
    setInput("");
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 font-sans flex flex-col">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl"></div>
      </div>

      {/* Navbar */}
      <nav className="bg-black/20 backdrop-blur-xl border-b border-white/10 px-6 py-4 flex justify-between items-center sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <a href="/" className="flex items-center gap-2">
            <div className="bg-blue-600 text-white font-black text-lg w-9 h-9 rounded-xl flex items-center justify-center">G</div>
            <span className="text-white font-bold text-lg">Getrij</span>
          </a>
          <div className="w-px h-5 bg-white/20"></div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span className="text-white/70 text-sm font-medium">AI Study Assistant</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={clearChat}
            className="text-white/50 hover:text-white text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-white/10 transition-all"
          >
            New Chat
          </button>
          <a href="/dashboard" className="text-white/50 hover:text-white text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-white/10 transition-all">
            Dashboard
          </a>
          <a href="/resources" className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all">
            Browse Resources
          </a>
        </div>
      </nav>

      <div className="flex-1 flex max-w-5xl mx-auto w-full px-4 py-6 gap-6">

        {/* Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 gap-4">
          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-4">
            <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-2">
              <span>📚</span> Study Subjects
            </h3>
            <div className="space-y-2">
              {subjects.map((subject) => (
                <button
                  key={subject.name}
                  onClick={() => handleSubjectSelect(subject)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm font-medium ${
                    selectedSubject?.name === subject.name
                      ? "bg-blue-600 text-white"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <span className="text-lg">{subject.emoji}</span>
                  {subject.name}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-yellow-400/10 border border-yellow-400/20 rounded-2xl p-4">
            <h3 className="text-yellow-400 font-bold text-sm mb-2">💡 Study Tips</h3>
            <ul className="text-white/60 text-xs space-y-2">
              <li>• Ask me to explain concepts step by step</li>
              <li>• Request practice questions on any topic</li>
              <li>• Ask for KCSE exam tips and strategies</li>
              <li>• I can help with essay writing too!</li>
            </ul>
          </div>
        </aside>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col bg-white/5 backdrop-blur border border-white/10 rounded-2xl overflow-hidden">

          {/* Chat Header */}
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center font-black text-gray-900 text-lg">
                G
              </div>
              <div>
                <p className="text-white font-bold text-sm">Getrij AI</p>
                <p className="text-green-400 text-xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block"></span>
                  Online — Ready to help
                </p>
              </div>
            </div>
            {selectedSubject && (
              <div className={`bg-gradient-to-r ${selectedSubject.color} text-white text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1`}>
                <span>{selectedSubject.emoji}</span> {selectedSubject.name}
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2" style={{ maxHeight: "calc(100vh - 320px)" }}>
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}

            {loading && (
              <div className="flex gap-3 mb-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center font-black text-gray-900 text-sm shrink-0">G</div>
                <TypingIndicator />
              </div>
            )}

            {/* Subject Quick Picks */}
            {showSubjects && messages.length === 1 && (
              <div className="mt-4">
                <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-3">Choose a subject to start</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {subjects.map((subject) => (
                    <button
                      key={subject.name}
                      onClick={() => handleSubjectSelect(subject)}
                      className="bg-white/5 hover:bg-white/15 border border-white/10 hover:border-white/20 rounded-xl p-3 text-left transition-all group"
                    >
                      <span className="text-2xl block mb-1">{subject.emoji}</span>
                      <span className="text-white/70 group-hover:text-white text-xs font-semibold transition-colors">{subject.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick prompts for selected subject */}
            {selectedSubject && messages.length > 1 && !loading && (
              <div className="mt-2">
                <p className="text-white/30 text-xs font-semibold uppercase tracking-wider mb-2">Quick questions</p>
                <div className="flex flex-wrap gap-2">
                  {selectedSubject.prompts.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="bg-white/5 hover:bg-blue-600/30 border border-white/10 hover:border-blue-400/30 text-white/60 hover:text-white text-xs px-3 py-1.5 rounded-full transition-all"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="px-4 py-4 border-t border-white/10">
            <div className="flex gap-3 items-end bg-white/10 border border-white/20 rounded-2xl px-4 py-3 focus-within:border-blue-400/50 transition-all">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask me anything about your studies... (Press Enter to send)"
                rows={1}
                className="flex-1 bg-transparent text-white placeholder-white/30 text-sm resize-none focus:outline-none leading-relaxed"
                style={{ maxHeight: "120px" }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = Math.min(target.scrollHeight, 120) + "px";
                }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white w-9 h-9 rounded-xl flex items-center justify-center transition-all shrink-0 font-bold"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                )}
              </button>
            </div>
            <p className="text-white/20 text-xs text-center mt-2">
              Getrij AI is powered by Claude — always verify important facts with your teacher
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
