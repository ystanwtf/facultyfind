/* Availability updated confirmation */
import { initLayout, formatTime, badge, toast, showDemoBanner } from "./ui.js";
import { isDemo, getAvailability } from "./data.js";
import { isAvailabilityActive } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);

async function render() {
  const availability = await getAvailability();
  if (!availability) {
    location.replace("update-availability.html");
    return;
  }
  const isAvailable = availability.status === "available";
  $("summary-badge").outerHTML = badge(isAvailable ? "available" : "unavailable");
  $("summary-expiry").textContent = isAvailable && availability.expires_at ? formatTime(availability.expires_at) : "No expiration";
  $("summary-status").textContent = !isAvailable || isAvailabilityActive(availability) ? "Active" : "Expired";
}

render().catch((error) => toast(error.message, "error"));
