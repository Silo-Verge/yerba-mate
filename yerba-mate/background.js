// Yerba Mate – background service worker.
// All state changes are serialized through a promise queue so overlapping
// popup messages, alarms and battery updates cannot interleave.
let queue = Promise.resolve();
function enqueue(fn) {
  const p = queue.then(fn);
  queue = p.catch(console.error);
  return p;
}

const DEFAULTS = { battery: true, threshold: 20, notifications: true };

async function getSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  return { ...DEFAULTS, ...settings };
}

// --- Battery monitor -------------------------------------------------------
// Service workers have no navigator.getBattery(), so an offscreen document
// watches the battery while a session is active and reports back.
async function hasMonitor() {
  const ctx = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
  });
  return ctx.length > 0;
}
async function ensureMonitor() {
  try {
    if (await hasMonitor()) return;
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["BATTERY_STATUS"],
      justification: "Restore normal sleep when the battery runs low.",
    });
  } catch (e) {
    console.error("Battery monitor unavailable", e);
  }
}
async function closeMonitor() {
  try {
    if (await hasMonitor()) await chrome.offscreen.closeDocument();
  } catch (e) {
    console.error(e);
  }
}
async function onBatteryStatus({ level, charging }) {
  const { session } = await chrome.storage.local.get("session");
  if (!session) return;
  const s = await getSettings();
  if (s.battery && !charging && level * 100 <= s.threshold)
    await stop("Battery protection activated");
}

// --- Session control -------------------------------------------------------
async function stop(reason) {
  chrome.power.releaseKeepAwake();
  await chrome.storage.local.remove("session");
  await chrome.alarms.clear("expiry");
  await closeMonitor();
  await icon(false);
  const s = await getSettings();
  if (reason && s.notifications !== false)
    await chrome.notifications
      .create({
        type: "basic",
        iconUrl: "icons/sleep-128.png",
        title: reason,
        message: "Normal sleep behavior restored.",
      })
      .catch(console.error);
}
async function icon(active) {
  await chrome.action.setIcon({
    path: Object.fromEntries(
      [16, 32, 48, 128].map((n) => [
        n,
        `icons/${active ? "awake" : "sleep"}-${n}.png`,
      ]),
    ),
  });
  await chrome.action.setTitle({
    title: "Yerba Mate — " + (active ? "Awake" : "Sleep"),
  });
}
async function apply() {
  const { session } = await chrome.storage.local.get("session");
  if (!session) return stop();
  if (session.end && session.end <= Date.now()) return stop("Timer complete");
  chrome.power.requestKeepAwake(session.mode);
  await icon(true);
  await ensureMonitor();
  if (session.end) await chrome.alarms.create("expiry", { when: session.end });
  else await chrome.alarms.clear("expiry");
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  enqueue(async () => {
    if (m.type === "start") {
      if (!["display", "system"].includes(m.mode))
        throw Error("Invalid wake mode.");
      if (
        !Number.isSafeInteger(m.end) ||
        (m.end !== 0 && m.end <= Date.now())
      )
        throw Error("Choose a valid future time.");
      await chrome.storage.local.set({ session: { mode: m.mode, end: m.end } });
      await apply();
    } else if (m.type === "stop") await stop();
    else if (m.type === "battery") await stop("Battery protection activated");
    else if (m.type === "batteryStatus") await onBatteryStatus(m);
    else throw Error("Unknown command");
    reply({ ok: true });
  }).catch((e) => reply({ ok: false, error: e.message }));
  return true;
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "expiry") enqueue(apply);
});
chrome.runtime.onStartup.addListener(() => enqueue(apply));
chrome.runtime.onInstalled.addListener(() => enqueue(apply));
