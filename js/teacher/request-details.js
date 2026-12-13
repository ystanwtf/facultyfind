/* Poke request details */
import { initLayout, escapeHtml, formatTime, formatDate, badge, toast, withBusy, queryParam, showDemoBanner } from "./ui.js";
import { isDemo, getRequest, respondToRequest } from "./data.js";
import { autoDeclineAt } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);
const id = queryParam("id");

function dayLabel(date) {
  const isToday = formatDate(date, { dateStyle: "medium" }) === formatDate(new Date(), { dateStyle: "medium" });
  return `${isToday ? "Today" : formatDate(date, { month: "short", day: "numeric", year: "numeric" })} · ${formatTime(date)}`;
}

function deadlineLabel(date) {
  const sameDay = formatDate(date, { dateStyle: "medium" }) === formatDate(new Date(), { dateStyle: "medium" });
  return sameDay ? formatTime(date) : `${formatDate(date, { month: "short", day: "numeric" })}, ${formatTime(date)}`;
}

async function render() {
  const request = id ? await getRequest(id) : null;
  if (!request) {
    $("request-content").innerHTML = `<p class="card empty">This request could not be found.</p>`;
    return;
  }

  const isPending = request.status === "pending";
  const autoDeclined = request.status === "declined" && !request.responded_at && !request.decline_reason;

  $("request-content").innerHTML = `
    <section class="card student-card">
      <div class="card-head">
        <h2 class="student-name">${escapeHtml(request.student_name)}</h2>
        ${badge(request.status)}
      </div>
      <p class="student-id">Student ID: ${escapeHtml(request.student_number)}</p>
      <p class="student-course">Course: ${escapeHtml(request.course)}</p>
    </section>

    <h2 class="section-title">Request Information</h2>
    <section class="card detail-list">
      <div class="detail-item"><h3>Purpose</h3><p>${escapeHtml(request.purpose)}</p></div>
      <div class="detail-item"><h3>Message</h3><p>${escapeHtml(request.message || "No message provided.")}</p></div>
      <div class="detail-item"><h3>Submitted</h3><p>${dayLabel(request.created_at)}</p></div>
    </section>

    ${
      isPending
        ? `<section class="card deadline-card">
            <h3>Response Deadline</h3>
            <p class="small">Automatic decline</p>
            <span class="deadline-time">${deadlineLabel(autoDeclineAt(request.created_at))}</span>
            <p class="tiny">Unanswered pending requests are automatically declined at 8:00 PM Philippine time on the submission date (requests sent after 8:00 PM get until 8:00 PM the next day).</p>
          </section>`
        : `<section class="card result-card">
            <strong>${request.status === "confirmed" ? "You confirmed this request." : autoDeclined ? "Automatically declined at 8:00 PM." : "You declined this request."}</strong>
            ${request.decline_reason ? `<p>Reason: ${escapeHtml(request.decline_reason)}</p>` : ""}
          </section>`
    }`;

  $("request-actions").hidden = !isPending;
  $("decline-link").href = `decline-request.html?id=${encodeURIComponent(request.id)}`;
}

$("confirm-btn").addEventListener("click", (e) =>
  withBusy(e.currentTarget, async () => {
    await respondToRequest(id, "confirmed");
    toast("Request confirmed. The student will be notified.", "success");
    await render();
  }),
);

render().catch((error) => toast(error.message, "error"));
