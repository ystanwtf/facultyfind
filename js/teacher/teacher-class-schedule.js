import { initLayout, escapeHtml, formatClock, ICONS, queryParam, toast } from "./ui.js";
import { getScheduleFaculty, getManagedClasses } from "./data.js";
import { TEACHING_DAYS, scheduleSummary } from "./schedule-helpers.js";

initLayout();
const $ = (id) => document.getElementById(id);
let day = queryParam("day") === null ? 1 : Number(queryParam("day"));
if (!Number.isInteger(day) || day < 0 || day > 6) day = 1;
let classes = [];
let faculty = [];
let facultyId = "";
function render() {
  $("day-tabs").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((value) => `<button class="day-tab" type="button" data-day="${value}" aria-pressed="${day === value}">${TEACHING_DAYS[value].slice(0, 3)}</button>`).join("");
  $("day-title").textContent = TEACHING_DAYS[day];
  const summary = scheduleSummary(classes);
  $("subject-count").textContent = summary.subjects;
  $("weekly-hours").textContent = `${Number(summary.hours.toFixed(2))} hrs`;
  const rows = classes.filter((row) => row.day_of_week === day).sort((a, b) => a.start_time.localeCompare(b.start_time));
  $("schedule-list").innerHTML = rows.map((row) => `<article class="card schedule-card"><p class="schedule-time">${formatClock(row.start_time)} – ${formatClock(row.end_time)}</p><h3 class="schedule-subject">${escapeHtml(row.subject)}</h3><p class="schedule-meta">${ICONS.user}${escapeHtml(row.section)}</p><p class="schedule-meta">${ICONS.calendarOutline}${escapeHtml(row.room)}</p><a class="btn btn-primary" href="edit-class-schedule.html?id=${encodeURIComponent(row.id)}&faculty=${encodeURIComponent(facultyId)}">Edit Class Schedule</a></article>`).join("") || '<p class="card empty">No classes scheduled.</p>';
  $("add-schedule").href = `add-class-schedule.html?faculty=${encodeURIComponent(facultyId)}`;
}
async function selectFaculty() {
  facultyId = $("faculty-select").value;
  const member = faculty.find((row) => row.id === facultyId);
  if (!member) return;
  $("faculty-name").textContent = member.full_name;
  $("faculty-department").textContent = member.department;
  $("faculty-status").textContent = member.status === "active" ? "Active faculty" : "Inactive faculty";
  classes = await getManagedClasses(facultyId);
  render();
}
$("day-tabs").addEventListener("click", (event) => {
  const target = event.target.closest("[data-day]");
  if (!target) return;
  day = Number(target.dataset.day);
  render();
});
$("faculty-select").addEventListener("change", () => selectFaculty().catch((error) => toast(error.message, "error")));
async function load() {
  try {
    faculty = await getScheduleFaculty();
    $("faculty-select").innerHTML = faculty.map((member) => `<option value="${escapeHtml(member.id)}">${escapeHtml(member.full_name)}</option>`).join("");
    if (faculty.some((member) => member.id === queryParam("faculty"))) $("faculty-select").value = queryParam("faculty");
    await selectFaculty();
    if (queryParam("saved")) toast("Demo schedule saved on this device.", "success");
  } catch (error) {
    $("schedule-list").innerHTML = `<p class="card empty">${escapeHtml(error.message)}</p>`;
    $("faculty-select").disabled = true;
    $("add-schedule").hidden = true;
  }
}
load();