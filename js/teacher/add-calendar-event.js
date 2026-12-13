/* Add a calendar event */
import { initLayout, toast, withBusy, queryParam, showDemoBanner } from "./ui.js";
import { isDemo, addEvent } from "./data.js";
import { timeToMinutes } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const form = document.getElementById("event-form");
const errorBox = document.getElementById("form-error");

/* Date/time fields show a placeholder until focused, then open the native picker. */
form.querySelectorAll("[data-picker]").forEach((input) => {
  const open = () => {
    if (input.type !== input.dataset.picker) input.type = input.dataset.picker;
    try { input.showPicker?.(); } catch { /* some browsers block showPicker */ }
  };
  input.addEventListener("focus", open);
  input.addEventListener("click", open);
  input.addEventListener("blur", () => { if (!input.value) input.type = "text"; });
});

const presetDate = queryParam("date");
if (presetDate && /^\d{4}-\d{2}-\d{2}$/.test(presetDate)) {
  form.elements.event_date.type = "date";
  form.elements.event_date.value = presetDate;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  errorBox.textContent = "";
  const data = Object.fromEntries(new FormData(form));
  const event = {
    title: String(data.title || "").trim(),
    category: data.category || "",
    event_date: data.event_date || "",
    start_time: data.start_time || "",
    end_time: data.end_time || "",
    location: String(data.location || "").trim() || null,
  };

  if (!event.title) return (errorBox.textContent = "Please enter an event title.");
  if (!event.category) return (errorBox.textContent = "Please select a category.");
  if (!event.event_date) return (errorBox.textContent = "Please select a date.");
  if (!event.start_time || !event.end_time) return (errorBox.textContent = "Please select a start and end time.");
  if (timeToMinutes(event.end_time) <= timeToMinutes(event.start_time)) return (errorBox.textContent = "End time must be after the start time.");

  withBusy(document.getElementById("save-event"), async () => {
    await addEvent(event);
    toast("Calendar event saved.", "success");
    setTimeout(() => (location.href = `teacher-calendar.html`), 700);
  });
});
