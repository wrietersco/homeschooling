// Shared by the app (lib/analytics.js) and the static /learn pages
// (scripts/seo/analytics.mjs). See docs/analytics.md.
//
// Google's script never runs in our pages. It runs in public/ga-frame.html,
// loaded from a different site, and hears from us only what is posted to it.
//
// The /learn script is built from the SOURCE of these functions, so each one may
// use only its arguments, browser globals and the other functions in this file.

export const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;
// The one host that is measured, and the address the frame is loaded from: the
// same hosting files on a different site, so the browser keeps the two apart.
export const SITE_HOST = "homeschooling.snapkodex.com";
export const FRAME_URL = "https://homeschooling-b3e57.web.app/ga-frame.html";

// A random id that lasts as long as the tab (memory only if storage is blocked).
export function tabClientId(win) {
  const KEY = "dh-ga-cid";
  const make = () => Math.floor(Math.random() * 2147483647) + "." + Math.floor(Date.now() / 1000);
  try {
    let id = win.sessionStorage.getItem(KEY);
    if (!/^\d+\.\d+$/.test(id || "")) {
      id = make();
      win.sessionStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return make();
  }
}

// Another site is reduced to its origin. Our own pages keep their path only when
// it is a public one.
export function safeReferrer(raw, origin) {
  try {
    if (!raw) return "";
    const url = new URL(raw);
    if (url.origin !== origin) return url.protocol + "//" + url.host + "/";
    return /^\/(learn|wikido)(\/[a-z0-9-]+)*$/i.test(url.pathname) ? origin + url.pathname : origin + "/";
  } catch {
    return "";
  }
}

// Adds the hidden frame. Returns send(name, page, method) and pause(); what is
// sent before the frame is ready waits for it. `page` must already be sanitised.
export function openFrame(win, doc, id, frameUrl) {
  const JAR = "dh-ga-jar";
  const frameOrigin = new URL(frameUrl).origin;
  // same site as the page would hand the frame the page itself
  if (frameOrigin === win.location.origin) return null;
  const frame = doc.createElement("iframe");
  let ready = false;
  let queue = [];
  let first = null;

  const post = (message) => {
    if (ready) frame.contentWindow.postMessage(message, frameOrigin);
    else queue.push(message);
  };

  win.addEventListener("message", (event) => {
    if (event.source !== frame.contentWindow || event.origin !== frameOrigin || !event.data) return;
    if (event.data.dh === "jar") {
      try { win.sessionStorage.setItem(JAR, JSON.stringify(event.data.jar)); } catch { /* memory only */ }
    }
    if (event.data.dh !== "ready" || ready || !first) return;
    let jar = {};
    try { jar = JSON.parse(win.sessionStorage.getItem(JAR)) || {}; } catch { /* a new one */ }
    ready = true;
    post({ dh: "init", id, cid: tabClientId(win), jar, page: first });
    queue.forEach(post);
    queue = [];
  });

  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.setAttribute("referrerpolicy", "no-referrer");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("tabindex", "-1");
  frame.setAttribute("title", "Visit statistics");
  // not style="": the /learn CSP forbids inline styles
  frame.style.position = "absolute";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.src = frameUrl;
  doc.body.appendChild(frame);

  return {
    send(name, page, method) {
      if (!first) first = page;
      post({ dh: "event", name, page, method });
    },
    pause() { post({ dh: "pause" }); },
  };
}
