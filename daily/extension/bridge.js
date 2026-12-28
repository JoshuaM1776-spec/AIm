// Aim Daily: on the website this extension came from, lets the page's copy of the app use the valley kept
// here, so there's one valley and not two. The site is named in the manifest (tools/build.mjs --site).
document.documentElement.dataset.aimDaily = chrome.runtime.getManifest().version;
addEventListener("message", async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.aimDaily !== "ask") return;
  let r;
  try { r = await chrome.runtime.sendMessage(e.data.m); } catch { r = { failed: "Aim Daily was updated. Reload this page." }; }
  window.postMessage({ aimDaily: "answer", id: e.data.id, r }, location.origin);
});
chrome.storage.onChanged.addListener(() => window.postMessage({ aimDaily: "changed" }, location.origin));
