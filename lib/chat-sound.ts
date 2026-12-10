"use client";

import { useSyncExternalStore } from "react";

/**
 * The customer's new-message sound (vande-0612 #036): on unless they switch it
 * off from the chat window's "…" menu. Kept in this browser only.
 */
const KEY = "esim_chat_sound";
const EVENT = "esim:chat-sound";

export function readChatSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setChatSoundOn(on: boolean): void {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useChatSoundOn(): boolean {
  return useSyncExternalStore(subscribe, readChatSoundOn, () => true);
}

let chime: HTMLAudioElement | null = null;

/** Rings once; a browser that blocks sound before any click stays silent. */
export function playChatChime(): void {
  try {
    chime ??= new Audio("/sound/chat.mp3");
    chime.volume = 0.5;
    chime.currentTime = 0;
    void chime.play().catch(() => {});
  } catch {
    // No audio here.
  }
}
