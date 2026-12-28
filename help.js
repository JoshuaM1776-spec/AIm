// Aim — Help (0.88): how Aim works, the shortcut as Chrome has it now, where your data is, common
// questions, and how to reach whoever publishes this copy of Aim (config.js: AIM_ABOUT, filled in at
// launch). Nothing here is sent anywhere.

const BRAND = chrome.runtime.getManifest().name;
const VERSION = chrome.runtime.getManifest().version;
for (const n of document.querySelectorAll("[data-brand]")) n.textContent = BRAND;
const $ = id => document.getElementById(id);
const about = self.AIM_ABOUT || {};
const site = String(about.siteUrl || "").trim().replace(/\/+$/, "");
const email = String(about.supportEmail || "").trim();

// The shortcut that opens Aim's popup: Chrome suggests Alt+Shift+A, unless another extension took it.
chrome.commands?.getAll?.().then(cmds => {
  const c = (cmds || []).find(x => x.name === "_execute_action");
  if (c?.shortcut) {
    $("shortcut").textContent = c.shortcut;
    $("shortcutNote").textContent = "Change it on Chrome's shortcuts page.";
  } else {
    $("shortcut").textContent = "Not set";
    $("shortcutNote").textContent = "Chrome didn't set one, maybe because another extension uses it. Choose your own on Chrome's shortcuts page.";
  }
}).catch(() => {});
$("shortcuts").onclick = () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }).catch(() => {});

if (site) Object.assign($("privacyLink"), { href: `${site}/privacy.html`, hidden: false }); // the policy lives on the website

// How to reach us: an email, the website, or else the store page's Support tab.
const link = (href, text, cls = "") => Object.assign(document.createElement("a"), { href, textContent: text, className: cls, target: "_blank", rel: "noopener" });
const row = $("contactRow");
if (email) row.append(link(`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`${BRAND} ${VERSION}`)}`, "Email us", "btn"));
if (site) row.append(link(`${site}/`, `${BRAND}'s website`));
if (!email && !site) $("contactText").textContent = `Tell us what happened on the Support tab of ${BRAND}'s Chrome Web Store page. It helps to say which page you were on.`;
$("version").textContent = `${BRAND} ${VERSION}`;
// Opened from "See what's new" or at #new: that's the note seen.
if (location.hash === "#new") chrome.runtime.sendMessage({ type: "whats-new-seen" }).catch(() => {});
