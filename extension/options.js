const form = document.getElementById("form");
const baseUrl = document.getElementById("baseUrl");
const token = document.getElementById("token");
const autoSend = document.getElementById("autoSend");
const result = document.getElementById("result");
const notify = document.getElementById("notify");
const notifyResult = document.getElementById("notifyResult");

chrome.storage.local.get(["baseUrl", "token", "autoSend", "notify"]).then((saved) => {
  autoSend.checked = saved.autoSend ?? true;
  notify.checked = saved.notify === true;
  // Most hosts use Innkeep Club; someone who runs their own Innkeep types its address instead.
  baseUrl.value = saved.baseUrl ?? "https://www.innkeep.club";
  token.value = saved.token ?? "";
});

/**
 * Notifications are asked for here, on the click, because the browser only
 * shows its permission question in answer to one. Saved at once, without
 * "Save and test".
 */
notify.addEventListener("change", async () => {
  notifyResult.textContent = "";
  if (!notify.checked) {
    await chrome.storage.local.set({ notify: false });
    await chrome.runtime.sendMessage({ type: "innkeep:notify-setup" });
    return;
  }
  const granted = await chrome.permissions
    .request({ permissions: ["notifications", "alarms"] })
    .catch(() => false);
  if (!granted) {
    notify.checked = false;
    notifyResult.textContent = "This browser did not allow notifications for the extension.";
    return;
  }
  await chrome.storage.local.set({ notify: true });
  const response = await chrome.runtime.sendMessage({ type: "innkeep:notify-setup", test: true });
  notifyResult.textContent = response?.ok
    ? "Notifications are on. While the browser is open, the extension asks your Innkeep every five minutes."
    : (response?.error ?? "Could not reach Innkeep. Connect the extension first, then tick this box again.");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let origin;
  try {
    origin = new URL(baseUrl.value).origin;
  } catch {
    result.textContent = "That address is not a valid URL.";
    return;
  }

  // Ask for access to this one address only. The port is left out: Safari
  // refuses a pattern that has one, and Chrome ignores it.
  const { protocol, hostname } = new URL(origin);
  const granted = await chrome.permissions
    .request({ origins: [`${protocol}//${hostname}/*`] })
    .catch(() => false);
  if (!granted) {
    result.textContent = "Permission to reach that address was declined.";
    return;
  }

  await chrome.storage.local.set({
    baseUrl: origin,
    token: token.value.trim(),
    autoSend: autoSend.checked,
  });
  result.textContent = "Testing…";
  const response = await chrome.runtime.sendMessage({ type: "innkeep:test" });
  if (!response?.ok) {
    result.textContent = response?.error ?? "Test failed.";
    return;
  }

  // A notifications line written before the extension was connected ("not connected yet")
  // would now contradict "Connected": set notifications up again and say how that went.
  notifyResult.textContent = "";
  if (notify.checked) {
    const notifying = await chrome.runtime.sendMessage({ type: "innkeep:notify-setup", test: true });
    notifyResult.textContent = notifying?.ok
      ? "Notifications are on. While the browser is open, the extension asks your Innkeep every five minutes."
      : (notifying?.error ?? "");
  }

  // Innkeep answers with the host's own reservations pages; opening one sends its rows.
  const links = Array.isArray(response.links) ? response.links : [];
  result.textContent = links.length
    ? "Connected. Now open your reservations: "
    : "Connected. Next, connect a calendar in ";
  const targets = links.length
    ? links.map((link) => ({ label: link.label, href: link.href }))
    : [{ label: "Innkeep", href: `${origin}/extension` }];
  targets.forEach((target, index) => {
    // Only pages on the platforms themselves, or the Innkeep just saved.
    if (
      !/^https:\/\/([a-z0-9-]+\.)*(airbnb\.[a-z.]+|booking\.com)\//.test(target.href) &&
      !target.href.startsWith(origin)
    )
      return;
    if (index > 0) result.append(", ");
    const anchor = document.createElement("a");
    anchor.href = target.href;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    anchor.textContent = target.label;
    result.append(anchor);
  });
  result.append(".");
});

/**
 * "Version 0.18.1 · What's new" at the foot of the page: the version in
 * manifest.json, linked to its GitHub Release (`extension-v<version>`, made
 * by .github/workflows/releases.yml), in French when the browser is.
 * (Kept in both popup.js and options.js: Safari's Xcode project lists each file.)
 */
function showVersion() {
  const link = document.getElementById("version");
  if (!link) return;
  const { version } = chrome.runtime.getManifest();
  const french = chrome.i18n.getUILanguage().toLowerCase().startsWith("fr");
  const words = french
    ? { news: "Nouveautés", label: `Nouveautés de l’extension Innkeep ${version}, sur GitHub` }
    : { news: "What’s new", label: `What’s new in the Innkeep extension ${version}, on GitHub` };
  link.href = `https://github.com/jetaix/Innkeep/releases/tag/extension-v${version}`;
  link.setAttribute("aria-label", words.label);
  link.title = words.label;
  document.getElementById("versionName").textContent = `Version ${version}`;
  document.getElementById("versionNews").textContent = words.news;
}
showVersion();
