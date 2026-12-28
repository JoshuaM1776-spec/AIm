// Aim's website: points the download buttons at the Chrome Web Store once there's a listing
// (config.js), and shows the Plus price and the contact address when they're set.
(() => {
  const C = window.AIM_SITE || {};
  for (const a of document.querySelectorAll("[data-get]")) {
    if (C.storeUrl) { a.href = C.storeUrl; a.rel = "noopener"; }
    else if (!C.preview) { a.removeAttribute("href"); a.textContent = "Coming soon to the Chrome Web Store"; a.classList.add("tonal"); }
    else if (a.classList.contains("big")) a.textContent = "Try the preview";
  }
  const note = document.querySelector("[data-get-note]");
  if (note && !C.storeUrl) note.textContent = C.preview ? "Coming soon to the Chrome Web Store. Until then, testers can install the preview." : "Free · Chrome, Edge and Brave on a computer";
  const price = document.querySelector("[data-plus-price]");
  if (price && C.plusPrice) price.textContent = C.plusPrice;
  for (const contact of document.querySelectorAll("[data-contact]")) {
    if (C.contactEmail) { contact.href = `mailto:${C.contactEmail}`; contact.hidden = false; }
  }
})();
