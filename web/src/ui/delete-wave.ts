/**
 * The colourful wave that runs over the page when something is deleted
 * (https://libraries.dev/waves). A change marked `meta: { wave: true }` starts
 * it as it is sent: the wave leaves from the button that was pressed and
 * passes over the page while the item goes, so the row is seen to leave.
 *
 * The library is loaded on the first deletion only, and the wave is drawn
 * over the page's frame, then taken down again: nothing watches the page
 * between deletions. Without WebGL 2, or when the visitor asks for reduced
 * motion, there is no wave.
 */

/** A deletion is matched with the control pressed for it within this long. */
const PRESS_WINDOW = 15_000;
/** The canvas stays under this many pixels, so a long page stays smooth. */
const MAX_PIXELS = 8_000_000;
/** A section shorter than this is too small for the wave to read: the frame takes it. */
const MIN_SECTION = 160;
/** Taken down this long after the wave, if the library never says it ended. */
const SAFETY = 6_000;

let last: { element: Element; at: number } | null = null;
let running: { destroy(): void } | null = null;

if (typeof document !== "undefined") {
  // Remembers what was pressed: a deletion asks first, so the press comes before the change.
  document.addEventListener(
    "click",
    (event) => {
      const control =
        event.target instanceof Element ? event.target.closest("button, a, [role=button]") : null;
      if (control) last = { element: control, at: Date.now() };
    },
    { capture: true },
  );
}

const still = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Where the wave runs: the open dialog the button is in, else the section of
 * the page it is in (the list the item leaves), else the page's frame. A
 * smaller area is pictured sooner, so its lens is there from the start.
 */
function areaFor(source: Element | null): HTMLElement | null {
  const dialog = source?.closest<HTMLElement>("dialog[open]");
  if (dialog) return dialog;
  const section = source?.closest<HTMLElement>("main section");
  if (section && section.getBoundingClientRect().height >= MIN_SECTION) return section;
  return document.querySelector<HTMLElement>("[data-wave-area]") ?? document.getElementById("main");
}

export async function deleteWave() {
  if (typeof window === "undefined" || still()) return;
  const pressed =
    last && Date.now() - last.at < PRESS_WINDOW && last.element.isConnected ? last.element : null;
  const area = areaFor(pressed);
  if (!area) return;

  let library: typeof import("distortion-waves");
  try {
    library = await import("distortion-waves");
  } catch {
    return; // Offline, or the file moved after a release: the deletion goes on without its wave.
  }
  if (!area.isConnected) return;

  running?.destroy();
  const rect = area.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const resolution = Math.min(dpr, Math.sqrt(MAX_PIXELS / Math.max(1, rect.width * rect.height)));

  const wave = new library.WaveController(area, area, null);
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    clearTimeout(safety);
    wave.destroy();
    if (running === handle) running = null;
  };
  const handle = { destroy: stop };
  running = handle;
  const safety = setTimeout(stop, SAFETY);

  wave.update({
    type: "vertical",
    palette: "colorful",
    resolution,
    // A deletion is quick: about 1.8 s from press to clear, half the library's reveal.
    waveStyle: { anticipation: 0.3, travel: 1.6, rimFade: 1.6, hairlineFade: 1.4, particleLife: 1.3 },
    onFinish: stop,
  });
  wave.play(pressed?.isConnected ? { source: pressed } : undefined);
}
