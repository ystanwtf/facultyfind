/* Teacher calendar */
import { initLayout, escapeHtml, formatClock, formatDate, toast, showDemoBanner } from "./ui.js";
import { isDemo, getEvents } from "./data.js";
import { phParts, phDate } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);
const CATEGORY_BADGE = {
  Class: "badge-green",
  Meeting: "badge-amber",
  Seminar: "badge-blue",
  "Approved Leave": "badge-amber",
  "Official Travel": "badge-blue",
  "Other Commitment": "badge-blue",
};

const today = phParts(new Date());
let viewYear = today.year;
let viewMonth = today.month; // 1-12
let selected = today.dateKey;
let events = [];

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

function renderMonth() {
  $("month-title").textContent = formatDate(phDate(keyOf(viewYear, viewMonth, 1), "12:00"), { month: "long", year: "numeric" });
  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const eventDays = new Set(events.map((e) => e.event_date));

  let html = "<span></span>".repeat(firstWeekday);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = keyOf(viewYear, viewMonth, d);
    const classes = ["day", key === today.dateKey && "is-today", key === selected && "is-selected", eventDays.has(key) && "has-event"]
      .filter(Boolean)
      .join(" ");
    html += `<button type="button" class="${classes}" data-date="${key}" aria-label="${key}" aria-pressed="${key === selected}">${d}</button>`;
  }
  $("days").innerHTML = html;
}

function renderEvents() {
  const list = events.filter((e) => e.event_date === selected).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const label = selected === today.dateKey ? "Today" : formatDate(phDate(selected, "12:00"), { month: "long", day: "numeric" });
  $("events-title").textContent = `Calendar Events · ${label}`;
  $("add-event-link").href = `add-calendar-event.html?date=${selected}`;
  $("event-list").innerHTML = list.length
    ? list
        .map(
          (e) => `<article class="card event-card fade-in">
            <div class="card-head">
              <h3 class="event-title">${escapeHtml(e.title)}</h3>
              <span class="badge ${CATEGORY_BADGE[e.category] || "badge-blue"}">Scheduled</span>
            </div>
            <p class="event-meta">${formatClock(e.start_time)} – ${formatClock(e.end_time)}${e.location ? ` · ${escapeHtml(e.location)}` : ""}</p>
          </article>`,
        )
        .join("")
    : `<p class="card empty">No events on this day.</p>`;
}

$("days").addEventListener("click", (e) => {
  const button = e.target.closest("[data-date]");
  if (!button) return;
  selected = button.dataset.date;
  renderMonth();
  renderEvents();
});

function shiftMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 1) { viewMonth = 12; viewYear--; }
  if (viewMonth > 12) { viewMonth = 1; viewYear++; }
  renderMonth();
}
$("prev-month").addEventListener("click", () => shiftMonth(-1));
$("next-month").addEventListener("click", () => shiftMonth(1));

getEvents()
  .then((rows) => {
    events = rows;
    renderMonth();
    renderEvents();
  })
  .catch((error) => toast(error.message, "error"));

renderMonth();
