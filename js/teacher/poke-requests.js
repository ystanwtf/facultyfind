/* My requests */
import { initLayout, escapeHtml, formatTime, formatDate, badge, toast, showDemoBanner } from "./ui.js";
import { isDemo, getRequests } from "./data.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);

function submittedLabel(date) {
  const sameDay = formatDate(date, { dateStyle: "medium" }) === formatDate(new Date(), { dateStyle: "medium" });
  return sameDay ? formatTime(date) : `${formatDate(date, { month: "short", day: "numeric" })} · ${formatTime(date)}`;
}

async function render() {
  const requests = await getRequests();
  const pending = requests.filter((r) => r.status === "pending");
  const history = requests.filter((r) => r.status !== "pending");

  $("stat-pending").textContent = pending.length;
  $("stat-confirmed").textContent = requests.filter((r) => r.status === "confirmed").length;
  $("stat-declined").textContent = requests.filter((r) => r.status === "declined").length;

  $("pending-list").innerHTML = pending.length
    ? pending
        .map(
          (r) => `<article class="card request-card fade-in">
            <div class="card-head">
              <h3 class="request-name">${escapeHtml(r.student_name)}</h3>
              ${badge("pending")}
            </div>
            <p class="request-purpose">${escapeHtml(r.purpose)}</p>
            <p class="request-time">Submitted: ${submittedLabel(r.created_at)}</p>
            <a class="btn" href="request-details.html?id=${encodeURIComponent(r.id)}">View Request</a>
          </article>`,
        )
        .join("")
    : `<p class="card empty">No pending requests right now.</p>`;

  $("history-list").innerHTML = history.length
    ? history
        .map(
          (r) => `<a class="card history-item" href="request-details.html?id=${encodeURIComponent(r.id)}">
            <span>
              <p class="strong">${escapeHtml(r.student_name)}</p>
              <p class="tiny">${escapeHtml(r.purpose)} · ${submittedLabel(r.created_at)}</p>
            </span>
            ${badge(r.status)}
          </a>`,
        )
        .join("")
    : `<p class="card empty">No previous requests yet.</p>`;
}

$("history-toggle").addEventListener("click", (e) => {
  const open = e.currentTarget.getAttribute("aria-expanded") !== "true";
  e.currentTarget.setAttribute("aria-expanded", String(open));
  $("history-list").hidden = !open;
});

render().catch((error) => toast(error.message, "error"));
