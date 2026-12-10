"use client";

import {
  Fragment,
  useState,
  useRef,
  useEffect,
  useCallback,
  type CSSProperties,
  type FormEvent,
  type ChangeEvent,
} from "react";
import { useChatSocket, type ChatMessage, type ChatMessageQuote } from "@/lib/chat-socket";
import { uploadToCloudinary, validateChatFile, type FileAttachment } from "@/lib/cloudinary";
import { useAuth } from "@/lib/auth";
import { MessageCircle, MessagesSquare, X, Send, Loader2, Paperclip, Image as ImageIcon, CornerUpLeft, CornerUpRight, MoreHorizontal, Maximize2, Minimize2, Bell, BellOff } from "lucide-react";
import { playChatChime, readChatSoundOn, setChatSoundOn, useChatSoundOn } from "@/lib/chat-sound";
import { chatDayLabel, chatTime, startsNewDay } from "@/lib/chat-days";
import { EmojiPicker, ReactionBar, ReactionPicker } from "./chat-reactions";
import { splitChatLinks } from "@/lib/chat-links";

// ===== Mobile layout (v3 #006) =====

/** Phones get the chat full screen; the 360px floating card was cramped there. */
const MOBILE_QUERY = "(max-width: 640px)";

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/**
 * The part of the screen the keyboard leaves visible. A full-screen chat sized
 * by `100vh` sits partly under the keyboard on iOS and gets shoved up, which is
 * what made the old window "nhỏ lại còn bị đẩy lên" — so it follows the visual
 * viewport instead.
 */
function useVisualViewportBox(enabled: boolean): CSSProperties | undefined {
  const [box, setBox] = useState<CSSProperties>();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) {
      setBox(undefined);
      return;
    }
    const update = () => {
      // No keyboard: the whole screen again, by CSS (vande-0612 #035). Folding
      // the keyboard away left the window at its keyboard-open height when
      // the last resize never came (iOS fires it mid-animation), and it had
      // to be dragged back up.
      if (viewport.height >= window.innerHeight - 1 && viewport.offsetTop <= 0) setBox(undefined);
      else setBox({ top: Math.max(0, viewport.offsetTop), height: viewport.height });
    };
    // Measured again once the keyboard has finished folding or opening.
    const timers: number[] = [];
    const settle = () => {
      update();
      for (const ms of [120, 350, 700]) timers.push(window.setTimeout(update, ms));
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("resize", settle);
    document.addEventListener("focusin", settle);
    document.addEventListener("focusout", settle);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("resize", settle);
      document.removeEventListener("focusin", settle);
      document.removeEventListener("focusout", settle);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [enabled]);
  return box;
}

/**
 * Touch keyboards have no Shift+Enter, so there Enter must stay a line break and
 * the send button sends — the same rule the admin chat uses (#007, v3 #006).
 */
function useEnterSends(): boolean {
  return !useMediaQuery("(pointer: coarse)");
}

// ===== Quoted-message helpers (#073) =====

/**
 * One line describing a quoted message. Attachment-only messages are stored
 * with the placeholder "📎", which says nothing in a quote — fall back to the
 * file name so the customer recognises what is being answered.
 */
function quoteSummary(quote: Pick<ChatMessageQuote, "message" | "fileName" | "fileType">) {
  const text = quote.message?.trim();
  if (text && text !== "📎") return text;
  if (quote.fileType?.startsWith("image/")) return quote.fileName || "Hình ảnh";
  if (quote.fileType?.startsWith("video/")) return quote.fileName || "Video";
  return quote.fileName || "Tệp đính kèm";
}

/**
 * Who wrote a quoted message, from the customer's point of view. The widget
 * only ever has two sides plus the bot, so no user lookup is needed.
 */
function quoteAuthorName(senderId: number | null, viewerId: number | null) {
  if (senderId === null) return "Hệ thống";
  if (viewerId !== null && senderId === viewerId) return "Bạn";
  return "Hỗ trợ viên";
}

// ===== Browser Title Notification Hook =====

function useTitleNotification(unreadCount: number, chatOpen: boolean) {
  const originalTitleRef = useRef<string>("");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!originalTitleRef.current) {
      originalTitleRef.current = document.title;
    }
  }, []);

  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // If chat is open or no unread, restore title
    if (chatOpen || unreadCount === 0) {
      document.title = originalTitleRef.current || document.title;
      return;
    }

    // Only flash when tab is not visible
    const handleVisibility = () => {
      if (document.hidden && unreadCount > 0 && !chatOpen) {
        startFlashing();
      } else {
        stopFlashing();
      }
    };

    const startFlashing = () => {
      if (intervalRef.current) return;
      let showNotification = true;
      intervalRef.current = setInterval(() => {
        document.title = showNotification
          ? `(${unreadCount}) Tin nhắn mới...`
          : (originalTitleRef.current || "esim.vn");
        showNotification = !showNotification;
      }, 1500);
    };

    const stopFlashing = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      document.title = originalTitleRef.current || document.title;
    };

    // Start immediately if hidden
    if (document.hidden && unreadCount > 0) {
      startFlashing();
    }

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopFlashing();
    };
  }, [unreadCount, chatOpen]);
}

// ===== Chat Bubble — fixed bottom-right =====

export function ChatBubble() {
  const [open, setOpen] = useState(false);
  const { unreadCount, markAsRead, incoming } = useChatSocket();

  // Browser title notification
  useTitleNotification(unreadCount, open);

  // A reply rings while the chat window is closed, or the tab is in the
  // background (vande-0612 #036) — unless the customer switched it off.
  const openNow = useRef(open);
  openNow.current = open;
  useEffect(() => {
    if (incoming === 0) return;
    if (openNow.current && !document.hidden) return;
    if (readChatSoundOn()) playChatChime();
  }, [incoming]);

  // The launcher opens two choices: the chat here, and Zalo, which most
  // Vietnamese customers prefer (vande-2011 #022).
  const [choicesOpen, setChoicesOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // The choices sit just above the launcher, wherever a page has moved it
  // (the destination page's sticky bar lifts it).
  const [choicesBottom, setChoicesBottom] = useState(88);

  const handleOpen = () => {
    setChoicesOpen(false);
    // No account needed any more: a visitor chats too (vande-2011 #023).
    setOpen(true);
    // Mark messages as read when opening chat
    markAsRead();
  };

  // "Chat với chuyên viên" links elsewhere on the site open the web chat
  // straight away, not the two choices.
  const openRef = useRef(handleOpen);
  openRef.current = handleOpen;
  useEffect(() => {
    const el = toggleRef.current;
    if (!el) return;
    const onOpen = () => openRef.current();
    el.addEventListener(OPEN_WEB_CHAT_EVENT, onOpen);
    return () => el.removeEventListener(OPEN_WEB_CHAT_EVENT, onOpen);
  }, []);

  const badge = (count: number, testId: string) =>
    count > 0 ? (
      <span
        className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-sm font-medium text-white shadow-md"
        data-testid={testId}
      >
        {count > 99 ? "99+" : count}
      </span>
    ) : null;

  const corner = "fixed right-6 z-50 transition-[bottom] duration-300";

  return (
    <>
      {/* The two choices, stacked above the launcher. */}
      {choicesOpen && !open && (
        <div
          className={`${corner} flex flex-col items-end gap-3`}
          style={{ bottom: choicesBottom }}
          data-testid="chat-choices"
        >
          <a
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setChoicesOpen(false)}
            className="group flex items-center gap-2"
            aria-label="Nhắn tin qua Zalo"
            data-testid="chat-choice-zalo"
          >
            <span className="rounded-full bg-white px-3 py-1 text-sm font-medium text-gray-800 shadow-md">
              Zalo
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0068ff] text-white shadow-lg transition-transform group-hover:scale-105">
              <ZaloMark />
            </span>
          </a>
          <button
            type="button"
            onClick={handleOpen}
            className="group flex items-center gap-2"
            aria-label="Chat với esim.vn"
            data-testid="chat-choice-web"
          >
            <span className="rounded-full bg-white px-3 py-1 text-sm font-medium text-gray-800 shadow-md">
              Chat trên web
            </span>
            <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#5353ff] text-white shadow-lg transition-transform group-hover:scale-105">
              <MessageCircle className="h-6 w-6" />
              {badge(unreadCount, "chat-choice-web-unread")}
            </span>
          </button>
        </div>
      )}

      {/* Floating launcher */}
      <button
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            const top = toggleRef.current?.getBoundingClientRect().top;
            if (top !== undefined) setChoicesBottom(window.innerHeight - top + 12);
            setChoicesOpen((v) => !v);
          }
        }}
        // On a phone the open chat fills the screen and has its own close
        // button; the floating one would only sit over the send box (#070).
        className={`${corner} bottom-[calc(1.5rem+var(--buy-bar-h,0px))] h-14 w-14 items-center justify-center rounded-full bg-[#1a1a1a] text-white shadow-lg transition-transform hover:scale-105 active:scale-95 ${open ? "hidden sm:flex" : "flex"}`}
        aria-label={open || choicesOpen ? "Close chat" : "Open support chat"}
        aria-expanded={choicesOpen}
        id="chat-bubble-toggle"
        ref={toggleRef}
      >
        {open || choicesOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <MessagesSquare className="h-6 w-6" />
            {/* New messages from the team, waiting to be seen. */}
            {badge(unreadCount, "chat-unread")}
          </>
        )}
      </button>

      {/* Chat window */}
      {open && <ChatWindow onClose={() => setOpen(false)} />}
    </>
  );
}

const ZALO_URL = "https://zalo.me/0976898989";

/**
 * Sent to #chat-bubble-toggle to open the web chat itself (vande-2011 #022):
 * a click on the launcher now only shows the two choices.
 */
export const OPEN_WEB_CHAT_EVENT = "esim:open-web-chat";

/** The word "Zalo" in a speech bubble, white on the Zalo blue. */
function ZaloMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
      <path
        d="M16 4C8.8 4 3 8.9 3 15c0 3.4 1.8 6.4 4.6 8.4L6.5 28l5-2.6c1.4.4 2.9.6 4.5.6 7.2 0 13-4.9 13-11S23.2 4 16 4z"
        fill="#fff"
      />
      <text
        x="16"
        y="18.5"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="Arial, sans-serif"
        fill="#0068ff"
      >
        Zalo
      </text>
    </svg>
  );
}

// ===== Chat Window =====

function ChatWindow({ onClose }: { onClose: () => void }) {
  const { connected, messages, sendMessage, error, userId, markAsRead, react, guest } =
    useChatSocket({ asGuest: true });
  const { openAuthModal } = useAuth();
  const [input, setInput] = useState("");
  const [uploading, setUploading] = useState(false);
  /** Message being quoted, cleared once the reply is sent (#073). */
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** The image being viewed in place, instead of a new Cloudinary tab. */
  const [viewingImage, setViewingImage] = useState<{ url: string; alt: string } | null>(null);
  // Desktop window enlarged 1.5× from its "…" menu (vande-1411 #036).
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const soundOn = useChatSoundOn();
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const viewportBox = useVisualViewportBox(isMobile);
  const enterSends = useEnterSends();

  // A full-screen chat over a scrollable page lets the page scroll underneath.
  // `overflow: hidden` on the body alone does not stop that on phones (iOS
  // Safari above all): the page kept moving behind the chat and jumped when the
  // keyboard opened (doitac-1410 #070). So the page is pinned where the reader
  // was, and put back exactly there when the chat closes.
  useEffect(() => {
    if (!isMobile) return;
    const scrollY = window.scrollY;
    const body = document.body.style;
    const html = document.documentElement.style;
    const previous = {
      bodyOverflow: body.overflow,
      bodyPosition: body.position,
      bodyTop: body.top,
      bodyWidth: body.width,
      htmlOverflow: html.overflow,
    };
    html.overflow = "hidden";
    body.overflow = "hidden";
    body.position = "fixed";
    body.top = `-${scrollY}px`;
    body.width = "100%";
    return () => {
      html.overflow = previous.htmlOverflow;
      body.overflow = previous.bodyOverflow;
      body.position = previous.bodyPosition;
      body.top = previous.bodyTop;
      body.width = previous.bodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [isMobile]);

  // With the keyboard up a phone pans the page under the chat when a swipe
  // reaches past the message list (vande-0612 #035): only a swipe the list
  // (or the text box) can still take is let through.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isMobile) return;
    let startY = 0;
    const onStart = (e: TouchEvent) => {
      startY = e.touches[0]?.clientY ?? 0;
    };
    const onMove = (e: TouchEvent) => {
      const dy = (e.touches[0]?.clientY ?? 0) - startY;
      let el = e.target instanceof Element ? e.target : null;
      while (el && el !== panelRef.current) {
        const style = window.getComputedStyle(el);
        const scrolls = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
        if (scrolls) {
          const atTop = el.scrollTop <= 0;
          const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
          if ((dy > 0 && !atTop) || (dy < 0 && !atBottom)) return;
          break;
        }
        el = el.parentElement;
      }
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
    };
  }, [isMobile]);

  // Grow with the message up to ~5 lines, then scroll inside the box.
  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    // Empty: one line (vande #046). Measuring an empty box sized it to the
    // placeholder, which wraps to two lines on a phone, so the box was drawn
    // taller and snapped down on the first key.
    if (!input) {
      box.style.height = "";
      return;
    }
    box.style.height = "auto";
    box.style.height = `${Math.min(Math.max(box.scrollHeight, 40), 120)}px`;
  }, [input]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input when window opens & mark as read
  useEffect(() => {
    inputRef.current?.focus();
    markAsRead();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !connected) return;
    sendMessage(input, undefined, replyTo?.id);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "";
    setReplyTo(null);
    // Keep the box focused, so a phone keeps its keyboard and the page does
    // not drop when the keyboard folds away (vande-1411 #036).
    inputRef.current?.focus({ preventScroll: true });
  };

  const startReply = useCallback((message: ChatMessage) => {
    setReplyTo(message);
    inputRef.current?.focus();
  }, []);

  /** Scroll the quoted original into view when its quote is tapped (#073). */
  const jumpToMessage = useCallback((messageId: number) => {
    const target = document.getElementById(`chat-msg-${messageId}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const sendFile = useCallback(async (file: File) => {
    const validationError = validateChatFile(file);
    if (validationError) return;

    setUploading(true);
    try {
      const attachment = await uploadToCloudinary(file);
      sendMessage(input || "", attachment, replyTo?.id);
      setInput("");
      setReplyTo(null);
    } catch {
      // Upload failed silently
    } finally {
      setUploading(false);
      // Reset file input
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [input, sendMessage, replyTo]);

  const handleFileSelect = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void sendFile(file);
  }, [sendFile]);

  return (
    <div
      ref={panelRef}
      className={
        isMobile
          ? "fixed inset-x-0 top-0 z-[1000] flex h-[100dvh] w-full flex-col overflow-hidden overscroll-none bg-white"
          : "fixed bottom-24 right-6 z-[1000] flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-[width,height] duration-200"
      }
      // Desktop: 360×480, or 1.5× that when enlarged, never taller than the
      // window leaves room for (vande-1411 #036).
      style={
        isMobile
          ? viewportBox
          : expanded
            ? { width: "540px", maxWidth: "calc(100vw - 3rem)", height: "min(720px, calc(100vh - 7rem))" }
            : { width: "360px", height: "480px" }
      }
      data-expanded={expanded ? "true" : undefined}
      role="dialog"
      aria-label="Support chat"
      data-testid="chat-window"
      data-fullscreen={isMobile ? "true" : undefined}
    >
      {/* Header */}
      <div className="flex items-center justify-between bg-[#1a1a1a] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5" />
          <div>
            <p className="text-base sm:text-sm font-semibold leading-tight">Hỗ trợ</p>
            <p className="text-sm sm:text-xs text-gray-300">
              {connected ? "Đang kết nối" : "Đang kết nối lại…"}
            </p>
          </div>
        </div>
        <div className="relative flex items-center gap-1">
          {/* "…": the new-message sound on or off (vande-0612 #036), and on a
              computer, enlarge or shrink the window (vande-1411 #036). */}
          <>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded-full p-1 transition-colors hover:bg-white/20"
                aria-label="Tuỳ chọn cửa sổ"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                data-testid="chat-window-menu"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-7 top-8 z-10 min-w-[210px] overflow-hidden rounded-xl border border-gray-200 bg-white py-1 text-sm text-gray-800 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={soundOn}
                    onClick={() => {
                      setChatSoundOn(!soundOn);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-gray-100"
                    data-testid="chat-sound-toggle"
                  >
                    {soundOn ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                    {soundOn ? "Tắt âm thanh thông báo" : "Bật âm thanh thông báo"}
                  </button>
                  {!isMobile && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExpanded((e) => !e);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-gray-100"
                    data-testid="chat-window-resize"
                  >
                    {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    {expanded ? "Thu gọn cửa sổ" : "Mở rộng cửa sổ"}
                  </button>
                  )}
                </div>
              )}
            </>
          <button
            onClick={onClose}
            className="rounded-full p-1 transition-colors hover:bg-white/20"
            aria-label="Close chat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages area */}
      {/* overscroll-contain: reaching the end of the messages must not drag
          the page behind along with it (doitac-1410 #070). */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3 bg-gray-50">
        {messages.length === 0 && !error && (
          <div className="flex h-full items-center justify-center">
            <p className="text-base sm:text-sm text-gray-400 text-center">
              {connected
                ? "Chào bạn! Hãy gửi tin nhắn để được hỗ trợ."
                : "Đang kết nối…"}
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}

        {messages.map((msg, i) => (
          <Fragment key={msg.id}>
            {/* "Hôm nay", "Hôm qua" or the date, centred (vande-1411 #036). */}
            {startsNewDay(msg.createdAt, messages[i - 1]?.createdAt) && (
              <div className="flex justify-center py-1" data-testid="chat-day">
                <span className="rounded-full bg-gray-200/80 px-3 py-0.5 text-[12px] font-medium text-gray-600">
                  {chatDayLabel(msg.createdAt)}
                </span>
              </div>
            )}
            <MessageBubble
              message={msg}
              isOwn={msg.senderId === userId}
              viewerId={userId}
              onReply={startReply}
              onJumpToQuoted={jumpToMessage}
              onViewImage={setViewingImage}
              onReact={(emoji) => react(msg.id, emoji)}
            />
          </Fragment>
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* Quoted message chip — the reply the customer is about to send (#073) */}
      {replyTo && (
        <div
          className="flex items-center gap-2 border-t border-gray-200 bg-gray-50 px-3 py-2"
          data-testid="chat-reply-preview"
        >
          <CornerUpLeft className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <div className="min-w-0 flex-1 border-l-2 border-[#5353ff] pl-2">
            <p className="truncate text-[12px] font-medium text-gray-600">
              Đang trả lời {quoteAuthorName(replyTo.senderId, userId).toLowerCase()}
            </p>
            <p className="truncate text-[12px] text-gray-500">{quoteSummary(replyTo)}</p>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            className="shrink-0 rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-600"
            aria-label="Hủy trả lời"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Input area */}
      {/* A visitor chats as a guest (vande-2011 #023). */}
      {guest && (
        <div
          className="border-t border-gray-100 bg-white px-3 pt-2 text-[12px] leading-4 text-gray-500"
          data-testid="chat-guest-note"
        >
          Bạn đang chat với tư cách khách.{" "}
          <button type="button" onClick={openAuthModal} className="font-medium text-[#5353ff] hover:underline">
            Đăng nhập
          </button>{" "}
          để gửi ảnh và giữ lịch sử trò chuyện.
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          // Esc backs out of the quote without clearing what has been typed
          if (e.key === "Escape" && replyTo) {
            e.preventDefault();
            setReplyTo(null);
          }
        }}
        className="flex items-center gap-2 border-t border-gray-200 bg-white px-3 py-2"
      >
        {/* File attachment button: needs an account, so a visitor has no
            upload path at all (vande-2011 #023). */}
        {!guest && (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={!connected || uploading}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-40"
          aria-label="Attach file"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
        </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileSelect}
          className="hidden"
          aria-hidden="true"
        />

        {/* The box (vande-2011 #020): one line high until a second line is
            typed, the emoji button inside it on the left, a focus border in
            the brand blue like the CMS, and the Shift+Enter hint in small
            type on the same line instead of a second line with a scrollbar.
            16px text on phones: iOS zooms into anything smaller. */}
        <div className="relative min-w-0 flex-1">
          <div className="absolute bottom-0 left-0.5 top-0 z-10 flex items-center">
            <EmojiPicker
              large
              disabled={!connected}
              onPick={(emoji) => {
                const box = inputRef.current;
                const start = box?.selectionStart ?? input.length;
                const end = box?.selectionEnd ?? input.length;
                setInput(input.slice(0, start) + emoji + input.slice(end));
                requestAnimationFrame(() => {
                  box?.focus({ preventScroll: true });
                  box?.setSelectionRange(start + emoji.length, start + emoji.length);
                });
              }}
            />
          </div>
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              // Grow with the text (up to max-h) so a line started with
              // Shift+Enter is actually visible while typing (#005, round 4).
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.max(el.scrollHeight, 40)}px`;
            }}
            onPaste={(e) => {
              // A copied picture or screenshot pasted into the box is sent
              // like the paperclip, as in Zalo (vande-0612 #036). Text pastes
              // as text; a visitor has no upload path (#023).
              const file = Array.from(e.clipboardData?.files ?? [])[0];
              if (!file || guest || uploading || !connected) return;
              e.preventDefault();
              void sendFile(file);
            }}
            onKeyDown={(e) => {
              // Never send mid-composition: Vietnamese IMEs (Telex/VNI) use Enter
              // to commit the word being typed.
              if (e.key === "Enter" && !e.shiftKey && enterSends && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            enterKeyHint={enterSends ? "send" : "enter"}
            placeholder={enterSends ? "" : "Nhập tin nhắn…"}
            className="block h-10 max-h-[120px] min-h-10 w-full resize-none overflow-y-auto rounded-2xl border-2 border-gray-200 bg-gray-50 py-[6px] pl-10 pr-2 text-base leading-6 outline-none transition-colors focus:border-[#5353ff] focus:bg-white sm:text-sm"
            disabled={!connected}
            aria-label="Chat message input"
            data-testid="chat-input"
          />
          {enterSends && !input && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-10 right-1 flex items-center gap-0.5 overflow-hidden whitespace-nowrap text-gray-400"
              data-testid="chat-hint"
            >
              <span className="shrink-0 text-base sm:text-[13px]">Nhập tin nhắn…</span>
              <span className="truncate text-[10px] tracking-tight">· Shift+Enter: xuống dòng</span>
            </span>
          )}
        </div>
        <button
          type="submit"
          // Tapping send must not take the focus from the box: on a phone that
          // folds the keyboard and the page jumps down (vande-1411 #036).
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          disabled={!connected || (!input.trim() && !uploading)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a1a1a] text-white transition-opacity disabled:opacity-40"
          aria-label="Send message"
        >
          {!connected ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>

      {viewingImage && (
        <ImageViewer
          url={viewingImage.url}
          alt={viewingImage.alt}
          onClose={() => setViewingImage(null)}
        />
      )}
    </div>
  );
}

// ===== In-place image viewer (v3 #006) =====

/**
 * Opens an attached image over the chat. A link to the Cloudinary file used to
 * leave the site, and on a phone the only way back was closing that tab.
 */
function ImageViewer({ url, alt, onClose }: { url: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-label="Xem hình ảnh"
      data-testid="chat-image-viewer"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/25"
        aria-label="Đóng"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={url}
        alt={alt}
        className="max-h-full max-w-full object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

// ===== Single message bubble =====

function MessageBubble({
  message,
  isOwn,
  viewerId,
  onReply,
  onJumpToQuoted,
  onViewImage,
  onReact,
}: {
  message: ChatMessage;
  isOwn: boolean;
  viewerId: number | null;
  onReply?: (message: ChatMessage) => void;
  onJumpToQuoted?: (messageId: number) => void;
  onViewImage?: (image: { url: string; alt: string }) => void;
  /** React to this message (vande-1411 #037). */
  onReact?: (emoji: string) => void;
}) {
  // The time alone: the day is in the header above (vande-1411 #036).
  const time = chatTime(message.createdAt);

  const hasImage = !!(message.fileUrl && message.fileType?.startsWith("image/"));
  const hasVideo = !!(message.fileUrl && message.fileType?.startsWith("video/"));
  /**
   * An attachment-led bubble: the media carries the message, so the bubble drops
   * its padding and coloured pill and lets the media's own frame show. Video used
   * to be left out of this, which put a `rounded-2xl` coloured pill around every
   * clip — the over-rounded frame #039 is about.
   */
  const hasMedia = hasImage || hasVideo;
  const hasTextContent = !!(message.message && message.message !== "📎");

  return (
    <div
      id={`chat-msg-${message.id}`}
      data-testid={`chat-msg-${message.id}`}
      // The customer's own messages against the right edge, their reaction and
      // reply buttons on the left of them (vande-0612 #035): with the buttons
      // on the right, a short message floated in the middle of the window.
      className={`group flex scroll-mt-4 ${isOwn ? "flex-row-reverse justify-start" : "justify-start"}`}
    >
      {/* Admin logo — shown before admin messages */}
      {!isOwn && (
        <div className="flex-shrink-0 mr-2 mt-1">
          <img
            src="/logo/logo_chat.svg"
            alt="Admin"
            className="h-7 w-7 rounded-full object-cover border border-gray-200"
          />
        </div>
      )}
      <div
        className={`max-w-[75%] rounded-2xl text-base sm:text-sm leading-relaxed ${
          hasMedia && !hasTextContent
            ? "p-0 bg-transparent"
            : isOwn
              ? "px-3.5 py-2 bg-[#eef0ff] text-gray-900 border border-[#5353ff]/25 rounded-br-md"
              : "px-3.5 py-2 bg-white text-gray-800 border border-gray-200 rounded-bl-md"
        }`}
      >
        {/* Quoted message — what this reply is answering (#073) */}
        {message.replyTo && (
          <button
            type="button"
            onClick={() => onJumpToQuoted?.(message.replyTo!.id)}
            data-testid={`chat-quote-${message.id}`}
            className={`mb-1.5 block w-full border-l-2 pl-2 text-left ${
              hasMedia && !hasTextContent ? "px-3.5 pt-2" : ""
            } border-[#5353ff]`}
            title="Xem tin nhắn gốc"
          >
            <span
              className={`block truncate text-[12px] font-medium ${
                "text-gray-600"
              }`}
            >
              {quoteAuthorName(message.replyTo.senderId, viewerId)}
            </span>
            <span
              className="block truncate text-[12px] text-gray-500"
            >
              {quoteSummary(message.replyTo)}
            </span>
          </button>
        )}

        {/* File attachment preview */}
        {message.fileUrl && message.fileType?.startsWith("image/") && (
          <button
            type="button"
            onClick={() =>
              onViewImage?.({ url: message.fileUrl!, alt: message.fileName || "Hình ảnh" })
            }
            className="block cursor-zoom-in"
            aria-label="Xem hình ảnh"
            data-testid={`chat-image-${message.id}`}
          >
            <img
              src={message.fileUrl}
              alt={message.fileName || "Image"}
              className="max-w-full rounded-sm max-h-[200px] object-cover"
              loading="lazy"
            />
          </button>
        )}
        {hasVideo && (
          <video
            src={message.fileUrl!}
            controls
            data-testid={`chat-video-${message.id}`}
            // `rounded-sm`, the same barely-there radius the image sibling uses:
            // a video frame reads as a screen, and `rounded-lg` on top of the
            // bubble's own radius looked like a bubble inside a bubble (#039).
            className={`max-w-full rounded-sm max-h-[200px] ${hasTextContent ? "mb-1.5" : ""}`}
            preload="metadata"
          />
        )}

        {hasTextContent && (
          // Only the image case re-adds padding here: a video with a caption
          // already sits inside the bubble's own px-3.5, and adding more would
          // indent the caption twice.
          <p className={`whitespace-pre-wrap break-words ${hasImage ? "mt-1.5 px-3.5" : ""}`}>
            {/* Links staff send (e.g. a destination page) are tappable (#050). */}
            {splitChatLinks(message.message ?? "").map((part, index) =>
              part.type === "link" ? (
                <a
                  key={index}
                  href={part.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all underline underline-offset-2"
                >
                  {part.value}
                </a>
              ) : (
                <span key={index}>{part.value}</span>
              )
            )}
          </p>
        )}
        <p
          className={`mt-1 text-[12px] ${
            "text-gray-400"
          } text-right ${hasImage && !hasTextContent ? "px-1" : ""}`}
        >
          {time}
        </p>
        {/* Reactions, one per person (vande-1411 #037). */}
        <ReactionBar
          reactions={message.reactions}
          viewerId={viewerId}
          onReact={onReact}
          tone="light"
        />
      </div>

      {onReact && <ReactionPicker onReact={onReact} testId={`chat-react-${message.id}`} opensRight={isOwn} />}

      {/* Reply affordance. Always visible on touch — there is no hover there —
          and revealed on hover from a pointer, so the thread stays clean (#073). */}
      {onReply && (
        <button
          type="button"
          onClick={() => onReply(message)}
          data-testid={`chat-reply-${message.id}`}
          className={`${isOwn ? "mr-1" : "ml-1"} mt-1 flex h-7 w-7 shrink-0 items-center justify-center self-start rounded-full text-gray-400 transition-opacity hover:bg-gray-200 hover:text-gray-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100`}
          aria-label="Trả lời tin nhắn này"
          title="Trả lời tin nhắn này"
        >
          {/* The arrow turns towards the message it answers. */}
          {isOwn ? <CornerUpRight className="h-3.5 w-3.5" /> : <CornerUpLeft className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}
