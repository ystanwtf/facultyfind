/* Current availability details */
import { initLayout, formatTime, formatClock, escapeHtml, toast, showDemoBanner, ICONS } from "./ui.js";
import { isDemo, getAvailability, getClasses } from "./data.js";
import { isAvailabilityActive, ongoingClass } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);

async function render() {
  const [availability, classes] = await Promise.all([getAvailability(), getClasses()]);
  const active = isAvailabilityActive(availability);
  const current = ongoingClass(classes);
  const hero = $("status-hero");

  if (!availability) {
    hero.classList.add("is-off");
    $("status-icon").innerHTML = ICONS.close;
    $("status-name").textContent = "Not set";
    $("status-badge").className = "badge badge-unavailable";
    $("status-badge").textContent = "Inactive";
    $("status-text").textContent = "You haven't set your availability yet.";
  } else {
    const isAvailable = availability.status === "available";
    hero.classList.toggle("is-off", !active);
    $("status-icon").innerHTML = active ? ICONS.check : ICONS.close;
    $("status-name").textContent = isAvailable ? "Available" : "Unavailable";
    $("status-badge").className = `badge ${active || !isAvailable ? "badge-active" : "badge-unavailable"}`;
    $("status-badge").textContent = active || !isAvailable ? "Active" : "Expired";
    $("status-text").textContent = active
      ? "Your availability is currently confirmed."
      : isAvailable
        ? "Your availability update has expired."
        : "Students currently see you as unavailable.";

    $("info-start").textContent = formatTime(availability.start_time);
    $("info-status").textContent = isAvailable ? "Available" : "Unavailable";
    $("info-expiry").textContent = availability.expires_at ? formatTime(availability.expires_at) : "No expiration";
  }

  if (current) {
    hero.classList.add("is-class");
    $("priority-live").hidden = false;
    $("priority-live").textContent = `In Class now: ${escapeHtml(current.subject)} until ${formatClock(current.end_time)}`;
  }
}

render().catch((error) => toast(error.message, "error"));
