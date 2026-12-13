/* Teacher dashboard */
import { initLayout, escapeHtml, formatTime, formatClock, greeting, badge, toast, withBusy, showDemoBanner } from "./ui.js";
import { isDemo, requireTeacher, getAvailability, saveAvailability, getClasses, getRequests, respondToRequest } from "./data.js";
import { classesForDay, classStatus, phParts, studentFacingStatus } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);

async function renderGreeting() {
  const teacher = await requireTeacher();
  const firstName = (teacher.full_name || "Teacher").split(" ")[0];
  $("greeting").textContent = `${greeting()}, ${firstName === "Teacher" ? "Teacher" : firstName}!`;
}

async function renderAvailability() {
  const [availability, classes] = await Promise.all([getAvailability(), getClasses()]);
  const status = studentFacingStatus(availability, classes);
  $("availability-badge").outerHTML = `<span id="availability-badge">${badge(status)}</span>`;

  let note = "No active availability update.";
  if (status === "in_class") note = "Your scheduled class is shown to students right now.";
  else if (status === "available") note = availability.expires_at ? `Active until ${formatTime(availability.expires_at)}` : "Active until you change it";
  else if (availability?.status === "available") note = `Expired at ${formatTime(availability.expires_at)}`;
  $("availability-note").textContent = note;
}

async function renderClasses() {
  const classes = classesForDay(await getClasses(), phParts(new Date()).weekday);
  const list = $("class-list");
  if (!classes.length) {
    list.innerHTML = `<li class="empty">No classes scheduled today.</li>`;
    return;
  }
  list.innerHTML = classes
    .map((c) => {
      const status = classStatus(c);
      return `<li class="class-item">
        <span class="time">${formatClock(c.start_time)}</span>
        <div>
          <div class="subject">${escapeHtml(c.subject)}</div>
          <div class="meta">${escapeHtml(c.room)} · ${escapeHtml(c.section)}<br />Ends at ${formatClock(c.end_time)}</div>
          ${status === "ongoing" ? badge("ongoing") : ""}
        </div>
      </li>`;
    })
    .join("");
}

async function renderRequests() {
  const pending = (await getRequests()).filter((r) => r.status === "pending");
  $("request-count").textContent = `${pending.length} new`;
  $("bell-dot").hidden = pending.length === 0;

  const box = $("request-preview");
  if (!pending.length) {
    box.innerHTML = `<p class="empty">You're all caught up. No pending requests.</p>`;
    return;
  }
  const first = pending[pending.length - 1]; // oldest first – it expires soonest
  box.innerHTML = `
    <p class="request-preview-meta">${escapeHtml(first.student_name)} · ${escapeHtml(first.purpose)}</p>
    <div class="request-preview-actions">
      <button class="btn btn-success" type="button" id="quick-confirm">Confirm</button>
      <a class="btn" href="decline-request.html?id=${encodeURIComponent(first.id)}">Decline</a>
    </div>
    <a class="request-preview-foot" href="poke-requests.html">View all requests</a>`;

  $("quick-confirm").addEventListener("click", (e) =>
    withBusy(e.currentTarget, async () => {
      await respondToRequest(first.id, "confirmed");
      toast(`Request from ${first.student_name} confirmed.`, "success");
      await renderRequests();
    }),
  );
}

$("set-unavailable").addEventListener("click", (e) =>
  withBusy(e.currentTarget, async () => {
    await saveAvailability({ status: "unavailable", expiresAt: null });
    toast("You are now shown as unavailable.", "success");
    await renderAvailability();
  }),
);

Promise.all([renderGreeting(), renderAvailability(), renderClasses(), renderRequests()]).catch((error) => {
  console.error(error);
  toast(error.message, "error");
});
