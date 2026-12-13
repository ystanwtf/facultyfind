/**
 * FacultyFind – shared UI helpers for every teacher screen.
 * Renders the logo, bottom navigation and icons, plus small formatting helpers.
 */
import { TIME_ZONE } from "./rules.js";

const svg = (body, extra = "") =>
  `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" ${extra}>${body}</svg>`;
const stroke = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

export const ICONS = {
  home: svg('<path fill="currentColor" d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3L12 3z"/>'),
  calendar: svg('<path fill="currentColor" d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3V2zm12 8H5v9h14v-9z"/>'),
  file: svg('<path fill="currentColor" d="M6 2h8l6 6v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm7 1.5V9h5.5L13 3.5zM8 12v2h8v-2H8zm0 4v2h8v-2H8z"/>'),
  user: svg('<circle cx="12" cy="7.5" r="4.5" fill="currentColor"/><path fill="currentColor" d="M3 21c0-4.4 4-7.5 9-7.5s9 3.1 9 7.5H3z"/>'),
  bell: svg('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>', stroke),
  back: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>', stroke),
  chevronRight: svg('<path d="m9 6 6 6-6 6"/>', stroke),
  chevronLeft: svg('<path d="m15 6-6 6 6 6"/>', stroke),
  chevronDown: svg('<path d="m6 9 6 6 6-6"/>', stroke),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', stroke),
  check: svg('<path d="M5 12.5 10 17l9-10"/>', stroke),
  checkCircle: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.5L16 9.5"/>', stroke),
  clock: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/>', stroke),
  calendarOutline: svg('<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4"/>', stroke),
  calendarDots: svg('<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4M7.5 13h.01M12 13h.01M16.5 13h.01M7.5 17h.01M12 17h.01M16.5 17h.01"/>', stroke),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', stroke),
  avatar: svg('<circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="9.5" r="3.8" fill="currentColor"/><path fill="currentColor" d="M5.2 18.6c1.3-2.6 3.9-4.1 6.8-4.1s5.5 1.5 6.8 4.1A9 9 0 0 1 12 21.5a9 9 0 0 1-6.8-2.9z"/>'),
};

const LOGO_SVG = `
<svg class="logo-mark" viewBox="0 0 48 56" aria-hidden="true">
  <path d="M24 3 44 10v17c0 13-8.6 22.6-20 26C12.6 49.6 4 40 4 27V10L24 3z" fill="#071f5b"/>
  <path d="M24 8.5 39.5 14v13c0 10-6.4 17.8-15.5 20.8C14.9 44.8 8.5 37 8.5 27V14L24 8.5z" fill="#fff"/>
  <path d="M24 12 38 18l-14 6-14-6 14-6z" fill="#071f5b"/>
  <path d="M35 19.5v6" stroke="#f5bf19" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="35" cy="26.5" r="1.6" fill="#f5bf19"/>
  <rect x="15" y="24" width="18" height="15" rx="3" fill="#071f5b"/>
  <g fill="#fff"><rect x="18" y="28" width="3" height="3" rx=".6"/><rect x="22.5" y="28" width="3" height="3" rx=".6"/><rect x="27" y="28" width="3" height="3" rx=".6"/><rect x="18" y="32.5" width="3" height="3" rx=".6"/><rect x="22.5" y="32.5" width="3" height="3" rx=".6"/></g>
</svg>`;

const NAV_ITEMS = [
  { key: "home", href: "teacher-dashboard.html", icon: "home", label: "Home" },
  { key: "calendar", href: "teacher-calendar.html", icon: "calendar", label: "Calendar" },
  { key: "requests", href: "poke-requests.html", icon: "file", label: "Requests" },
  { key: "profile", href: "teacher-profile.html", icon: "user", label: "Profile" },
];

/** Fills <div data-logo>, <nav data-nav="home">, <span data-icon="bell"> and <a data-back>. */
export function initLayout() {
  document.querySelectorAll("[data-logo]").forEach((el) => {
    el.classList.add("logo");
    el.innerHTML = `${LOGO_SVG}<span class="logo-text"><span class="logo-name">Faculty<em>Find</em></span><span class="logo-tag">FIND · CHECK · CONNECT</span></span>`;
  });

  document.querySelectorAll("[data-nav]").forEach((nav) => {
    const active = nav.dataset.nav;
    nav.classList.add("bottom-nav");
    nav.setAttribute("aria-label", "Main navigation");
    nav.innerHTML = NAV_ITEMS.map(
      (item) =>
        `<a class="nav-item${item.key === active ? " active" : ""}" href="${item.href}" aria-label="${item.label}"${
          item.key === active ? ' aria-current="page"' : ""
        }>${ICONS[item.icon]}</a>`,
    ).join("");
  });

  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = ICONS[el.dataset.icon] || "";
    el.classList.add("icon");
  });

  document.querySelectorAll("[data-back]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (history.length > 1 && !el.getAttribute("href")) {
        e.preventDefault();
        history.back();
      }
    });
  });
}

/* ---------------- Formatting ---------------- */

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

/** Date → "9:15 AM" (PH time). */
export function formatTime(date) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

/** "13:00:00" → "1:00 PM". */
export function formatClock(time) {
  const [h, m] = String(time).split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${suffix}`;
}

export function formatDate(date, options = { weekday: "long", month: "long", day: "numeric", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, ...options }).format(new Date(date));
}

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", hourCycle: "h23" }).format(now));
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

export function queryParam(name) {
  return new URLSearchParams(location.search).get(name);
}

/* ---------------- Feedback ---------------- */

export function toast(message, type = "info") {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    (document.querySelector(".phone") || document.body).appendChild(el);
  }
  el.textContent = message;
  el.dataset.type = type;
  el.classList.add("show");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove("show"), 2800);
}

/** Disables a button while an async action runs. */
export async function withBusy(button, action) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Please wait…";
  try {
    return await action();
  } catch (error) {
    console.error(error);
    toast(error.message || "Something went wrong. Please try again.", "error");
    return undefined;
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

/** Shows a small banner when the screens run on sample data. */
export function showDemoBanner(isDemo) {
  if (!isDemo || document.querySelector(".demo-banner")) return;
  const banner = document.createElement("p");
  banner.className = "demo-banner";
  banner.textContent = "Demo mode · add your Supabase keys in js/supabase-client.js";
  document.querySelector(".screen")?.prepend(banner);
}

export const STATUS_LABELS = {
  available: "Available",
  unavailable: "Unavailable",
  in_class: "In Class",
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined",
  completed: "Completed",
  ongoing: "Ongoing",
  upcoming: "Upcoming",
  scheduled: "Scheduled",
};

export function badge(status, extraClass = "") {
  return `<span class="badge badge-${status} ${extraClass}">${STATUS_LABELS[status] || escapeHtml(status)}</span>`;
}
