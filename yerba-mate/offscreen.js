// Runs in an offscreen document while a wake session is active.
// Reports battery status to the background worker on every change and once
// every 30 s (so a changed threshold is picked up without a battery event).
(async () => {
  if (!navigator.getBattery) return;
  const batt = await navigator.getBattery();
  const report = () =>
    chrome.runtime
      .sendMessage({
        type: "batteryStatus",
        level: batt.level,
        charging: batt.charging,
      })
      .catch(() => {});
  batt.addEventListener("levelchange", report);
  batt.addEventListener("chargingchange", report);
  setInterval(report, 30000);
  report();
})().catch(console.error);
