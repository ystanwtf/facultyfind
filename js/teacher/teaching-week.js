/* My teaching week (Monday to Friday, plus weekends that have classes) */
import { initLayout, escapeHtml, formatClock, formatDate, toast, showDemoBanner } from "./ui.js";
import { isDemo, getClasses } from "./data.js";
import { classesForDay, phParts, phDate } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const today = phParts(new Date());

/** Monday of the current week (PH time). Sunday belongs to the week that just ended. */
function mondayOfWeek() {
  const offset = today.weekday === 0 ? -6 : 1 - today.weekday;
  return new Date(phDate(today.dateKey, "12:00").getTime() + offset * 86400000);
}

function renderRange(monday) {
  const friday = new Date(monday.getTime() + 4 * 86400000);
  const month = formatDate(monday, { month: "long" });
  const sameMonth = month === formatDate(friday, { month: "long" });
  const end = sameMonth ? formatDate(friday, { day: "numeric" }) : formatDate(friday, { month: "long", day: "numeric" });
  document.getElementById("week-range").textContent =
    `${month} ${formatDate(monday, { day: "numeric" })}–${end}, ${formatDate(friday, { year: "numeric" })}`;
}

async function render() {
  const classes = await getClasses();
  const monday = mondayOfWeek();
  renderRange(monday);

  const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => (d >= 1 && d <= 5) || classesForDay(classes, d).length > 0);
  document.getElementById("week-days").innerHTML = days
    .map((weekday) => {
      const list = classesForDay(classes, weekday);
      const body = list.length
        ? list
            .map(
              (c) => `<div class="day-class">
                <p class="day-time">${formatClock(c.start_time)} – ${formatClock(c.end_time)}</p>
                <p class="day-meta">${escapeHtml(c.room)} ${escapeHtml(c.section)}</p>
              </div>`,
            )
            .join("")
        : `<p class="day-empty">No scheduled classes</p>`;
      return `<article class="card day-card${weekday === today.weekday ? " is-today" : ""}">
        <h2 class="day-name">${DAY_NAMES[weekday]}</h2>${body}
      </article>`;
    })
    .join("");
}

render().catch((error) => toast(error.message, "error"));
