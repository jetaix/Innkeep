import { useSyncExternalStore } from "react";

/**
 * Small sounds for the setup guide, made on the spot with Web Audio: no file
 * to download, nothing louder than a soft click. A tap when a step goes on,
 * two rising notes when a calendar reads, a short chord when the guide is
 * done, and a small bubble for each key in the keyboard shortcuts window. The host can turn them off; the choice stays in this browser.
 */
export type Sound = "tap" | "read" | "done" | "key";

const KEY = "innkeep-sounds";
const listeners = new Set<() => void>();
let context: AudioContext | null = null;

function on(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Whether sounds are on, and the switch for them. */
export function useSounds(): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    on,
    () => true,
  );
  return [
    value,
    (next) => {
      try {
        localStorage.setItem(KEY, next ? "on" : "off");
      } catch {
        // Private browsing: the switch holds for this page only.
      }
      for (const listener of listeners) listener();
      if (next) play("tap");
    },
  ];
}

/** One note: a sine with a fast attack and an exponential fall, quiet enough to sit under speech. */
function note(audio: AudioContext, frequency: number, at: number, length: number, level: number) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}

/**
 * A key going down: a small bubble, a rounded sine that rises a little in
 * pitch, very quiet and gone in under a tenth of a second, with the top
 * rolled off so it stays soft. Each press is a touch higher or lower, so a run of them does not
 * sound machine-made.
 */
function keyClick(audio: AudioContext, at: number) {
  const pitch = 1 + (Math.random() - 0.5) * 0.06;
  const oscillator = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(420 * pitch, at);
  oscillator.frequency.exponentialRampToValueAtTime(760 * pitch, at + 0.05);
  filter.type = "lowpass";
  filter.frequency.value = 1800;
  filter.Q.value = 0.5;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.02, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
  oscillator.connect(filter).connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.12);
}

/** Plays a sound if sounds are on and the browser allows it; never throws. */
export function play(sound: Sound) {
  if (typeof window === "undefined" || !on() || !("AudioContext" in window)) return;
  try {
    context ??= new AudioContext();
    const audio = context;
    // A browser starts audio suspended until the page has been touched.
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime + 0.01;
    if (sound === "key") {
      keyClick(audio, now);
    } else if (sound === "tap") {
      note(audio, 880, now, 0.07, 0.035);
    } else if (sound === "read") {
      // A fifth up: E5 then B5.
      note(audio, 659.25, now, 0.22, 0.05);
      note(audio, 987.77, now + 0.09, 0.3, 0.045);
    } else {
      // C major, rolled from the bottom: C5, E5, G5, C6.
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        note(audio, frequency, now + index * 0.07, 0.6 - index * 0.08, 0.04);
      });
    }
  } catch {
    // No sound is better than a broken step.
  }
}
