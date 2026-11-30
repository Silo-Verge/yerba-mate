const $ = (id) => document.getElementById(id);
let session = null,
  busy = false,
  batt = null,
  settings = {
    theme: "dark",
    battery: true,
    threshold: 20,
    notifications: true,
    remember: true,
  };
const ids = ["mode", "duration", "days", "hours", "minutes", "date", "time"];
const localDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function dateOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localDate(d);
}
function fields() {
  const v = $("duration").value;
  $("custom").hidden = v !== "custom";
  $("until").hidden = v !== "until";
}
function endTime() {
  const v = $("duration").value;
  if (v === "0") return 0;
  if (v === "until") {
    const t = new Date($("date").value + "T" + $("time").value).getTime();
    if (!Number.isFinite(t) || t <= Date.now())
      throw Error("Choose a future date and time.");
    return t;
  }
  let n = Number(v);
  if (v === "custom") {
    const a = ["days", "hours", "minutes"].map((k) => {
      if (!$(k).value || !$(k).checkValidity())
        throw Error("Enter valid whole numbers.");
      return Number($(k).value);
    });
    n = a[0] * 1440 + a[1] * 60 + a[2];
  }
  if (!Number.isInteger(n) || n <= 0)
    throw Error("Choose a positive duration.");
  return Date.now() + n * 60000;
}
function low() {
  return (
    settings.battery &&
    batt &&
    !batt.charging &&
    batt.level * 100 <= settings.threshold
  );
}
async function send(m) {
  if (busy) return;
  busy = true;
  try {
    const r = await chrome.runtime.sendMessage(m);
    if (!r?.ok) throw Error(r?.error || "Unable to change session");
    $("error").textContent = "";
    await render();
  } catch (e) {
    $("error").textContent = e.message;
  } finally {
    busy = false;
  }
}
async function start() {
  try {
    if (low())
      throw Error(
        "Battery limit reached. Connect power or change battery protection.",
      );
    await send({ type: "start", mode: $("mode").value, end: endTime() });
  } catch (e) {
    $("error").textContent = e.message;
  }
}
async function render() {
  const data = await chrome.storage.local.get("session");
  session =
    data.session && (!data.session.end || data.session.end > Date.now())
      ? data.session
      : null;
  const a = !!session;
  $("power").classList.toggle("active", a);
  $("power").setAttribute("aria-pressed", String(a));
  $("sun").toggleAttribute("hidden", !a);
  $("moon").toggleAttribute("hidden", a);
  $("status").textContent = a ? "Awake" : "Sleep";
  $("statusNote").textContent = a
    ? "Sleep prevention active"
    : "Normal sleep behavior restored";
  const s =
    a && session.end
      ? Math.max(0, Math.ceil((session.end - Date.now()) / 1000))
      : 0;
  $("remaining").textContent = a
    ? session.end
      ? `${s >= 86400 ? Math.floor(s / 86400) + "d " : ""}${[Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":")} ✎`
      : "∞ Forever ✎"
    : "—";
  $("remaining").disabled = !a;
  fields();
}
$("power").onclick = () => (session ? send({ type: "stop" }) : start());
$("apply").onclick = start;
$("remaining").onclick = () => {
  if (!session) return;
  const n = session.end
    ? Math.max(1, Math.ceil((session.end - Date.now()) / 60000))
    : 60;
  $("duration").value = "custom";
  $("days").value = Math.floor(n / 1440);
  $("hours").value = Math.floor((n % 1440) / 60);
  $("minutes").value = n % 60;
  fields();
  $("days").focus();
};
$("today").onclick = () => {
  $("date").value = dateOffset(0);
  savePrefs();
};
$("tomorrow").onclick = () => {
  $("date").value = dateOffset(1);
  savePrefs();
};
async function savePrefs() {
  if (settings.remember)
    await chrome.storage.local.set({
      preferences: Object.fromEntries(ids.map((k) => [k, $(k).value])),
    });
}
ids.forEach(
  (k) =>
    ($(k).onchange = () => {
      fields();
      savePrefs().catch(console.error);
    }),
);
function showSettings(v) {
  $("settingsPanel").hidden = !v;
  $("controls").hidden = v;
  document.querySelector("section").hidden = v;
}
$("settings").onclick = () => showSettings($("settingsPanel").hidden);
$("batteryNote").onclick = () => showSettings(true);
$("back").onclick = () => showSettings(false);
function paintBatteryLimit(value) {
  const range = $("threshold");
  const progress = (Number(value) - Number(range.min)) / (Number(range.max) - Number(range.min)) * 100;
  range.style.setProperty("--range-progress", `${progress}%`);
  $("percent").textContent = value + "%";
}
function displaySettings() {
  document.body.classList.toggle(
    "light",
    settings.theme === "light" ||
      (settings.theme === "auto" &&
        matchMedia("(prefers-color-scheme: light)").matches),
  );
  $("limit").hidden = !settings.battery;
  paintBatteryLimit(settings.threshold);
  $("explanation").textContent =
    `Restores normal sleep at ${settings.threshold}% battery unless charging.`;
  $("batteryStatus").textContent =
    (settings.battery
      ? batt
        ? `On · ${settings.threshold}%`
        : "Unavailable"
      : "Off");
}
async function check() {
  if (low() && session) await send({ type: "battery" });
  displaySettings();
}
for (const k of ["theme", "battery", "threshold", "notifications", "remember"])
  $(k).onchange = async () => {
    settings[k] =
      k === "threshold"
        ? Number($(k).value)
        : k === "theme"
          ? $(k).value
          : $(k).checked;
    await chrome.storage.local.set({ settings });
    if (!settings.remember) await chrome.storage.local.remove("preferences");
    displaySettings();
    await check();
  };
$("threshold").oninput = () => {
  paintBatteryLimit($("threshold").value);
};
(async () => {
  const data = await chrome.storage.local.get([
    "settings",
    "preferences",
    "session",
  ]);
  settings = { ...settings, ...data.settings };
  $("date").min = dateOffset(0);
  $("date").value = dateOffset(0);
  const d = new Date(Date.now() + 3600000);
  $("date").value = localDate(d);
  $("time").value =
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0");
  if (settings.remember && data.preferences)
    ids.forEach((k) => {
      if (data.preferences[k] != null) $(k).value = data.preferences[k];
    });
  if (!$("duration").value) $("duration").value = "60";
  if (!$("date").value || $("date").value < dateOffset(0))
    $("date").value = dateOffset(0);
  if (data.session) $("mode").value = data.session.mode;
  for (const k of [
    "theme",
    "battery",
    "threshold",
    "notifications",
    "remember",
  ]) {
    if (typeof settings[k] === "boolean") $(k).checked = settings[k];
    else $(k).value = settings[k];
  }
  $("version").textContent = "v" + chrome.runtime.getManifest().version;
  await render();
  if (navigator.getBattery)
    try {
      batt = await navigator.getBattery();
      batt.addEventListener("levelchange", check);
      batt.addEventListener("chargingchange", check);
    } catch (e) {
      console.warn(e);
    }
  await check();
  setInterval(() => render().then(check).catch(console.error), 1000);
})().catch((e) => ($("error").textContent = e.message));
