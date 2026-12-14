import { useSyncExternalStore } from "react";

/**
 * Small sounds for the setup guide, made on the spot with Web Audio: no file
 * to download, nothing louder than a soft click. A tap when a step goes on,
 * two rising notes when a calendar reads, a short chord when the guide is
 * done, and the soft click of a key in the keyboard shortcuts window. The host can turn them off; the choice stays in this browser.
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

let noise: AudioBuffer | null = null;

/**
 * A key going down: a few milliseconds of filtered noise over a low knock,
 * each press a little different so a run of them does not sound machine-made.
 */
function keyClick(audio: AudioContext, at: number) {
  if (!noise) {
    noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.03), audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const source = audio.createBufferSource();
  source.buffer = noise;
  source.playbackRate.value = 0.9 + Math.random() * 0.25;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2600 + Math.random() * 900;
  filter.Q.value = 1.4;
  const gain = audio.createGain();
  gain.gain.value = 0.09;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(at);
  note(audio, 150 + Math.random() * 30, at, 0.04, 0.03);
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
