/* Today's classes */
import { initLayout, escapeHtml, formatClock, formatDate, badge, toast, showDemoBanner } from "./ui.js";
import { isDemo, getClasses } from "./data.js";
import { classesForDay, classStatus, phParts } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const now = new Date();
document.getElementById("today-title").textContent =
  `${formatDate(now, { weekday: "long" })} · ${formatDate(now, { month: "long", day: "numeric", year: "numeric" })}`;

async function render() {
  const classes = classesForDay(await getClasses(), phParts(now).weekday);
  const box = document.getElementById("class-cards");
  if (!classes.length) {
    box.innerHTML = `<p class="card empty">No classes scheduled today. Enjoy your day!</p>`;
    return;
  }
  box.innerHTML = classes
    .map(
      (c) => `<article class="card class-card fade-in">
        <div class="card-head">
          <h2 class="class-time">${formatClock(c.start_time)} – ${formatClock(c.end_time)}</h2>
          ${badge(classStatus(c, now))}
        </div>
        <p class="class-subject">${escapeHtml(c.subject)}</p>
        <p class="class-meta">${escapeHtml(c.room)} · ${escapeHtml(c.section)}</p>
      </article>`,
    )
    .join("");
}

render().catch((error) => toast(error.message, "error"));
