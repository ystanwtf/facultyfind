/* Update availability */
import { initLayout, formatTime, toast, withBusy, showDemoBanner } from "./ui.js";
import { isDemo, getAvailability, saveAvailability } from "./data.js";
import { buildExpiry, phParts } from "./rules.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);
const form = $("availability-form");
const hourSelect = $("expiry-hour");
const minuteSelect = $("expiry-minute");
const meridiemButtons = document.querySelectorAll("[data-meridiem]");

let meridiem = "AM";
let applied = null; // { hour, minute, meridiem }

// Fill the time picker
hourSelect.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("");
minuteSelect.innerHTML = ["00", "15", "30", "45"].map((m) => `<option value="${m}">${m}</option>`).join("");

function setPicker({ hour, minute, meridiem: m }) {
  hourSelect.value = String(hour);
  minuteSelect.value = minute;
  meridiem = m;
  meridiemButtons.forEach((b) => {
    b.classList.toggle("active", b.dataset.meridiem === m);
    b.setAttribute("aria-checked", String(b.dataset.meridiem === m));
  });
}

function pickerValue() {
  return { hour: Number(hourSelect.value), minute: minuteSelect.value, meridiem };
}

function describe(value) {
  const expiry = buildExpiry(value.hour, value.minute, value.meridiem);
  const tomorrow = phParts(expiry).dateKey !== phParts(new Date()).dateKey;
  return `Expires at ${formatTime(expiry)}${tomorrow ? " tomorrow" : ""}`;
}

/** Default: the current availability's expiry, or one hour from now. */
async function loadDefaults() {
  const current = await getAvailability();
  const base = current?.expires_at && new Date(current.expires_at) > new Date() ? new Date(current.expires_at) : new Date(Date.now() + 60 * 60 * 1000);
  const { hour, minute } = phParts(base);
  const rounded = Math.ceil(minute / 15) * 15;
  const h24 = rounded === 60 ? (hour + 1) % 24 : hour;
  applied = { hour: h24 % 12 || 12, minute: String(rounded % 60).padStart(2, "0"), meridiem: h24 >= 12 ? "PM" : "AM" };
  setPicker(applied);
  $("expiry-applied").textContent = describe(applied);
  if (current?.status === "unavailable") form.elements.status.value = "unavailable";
  syncStatus();
}

function syncStatus() {
  const available = form.elements.status.value === "available";
  $("expiry-card").classList.toggle("is-disabled", !available);
  $("expiry-card").setAttribute("aria-disabled", String(!available));
}

meridiemButtons.forEach((button) =>
  button.addEventListener("click", () => setPicker({ ...pickerValue(), meridiem: button.dataset.meridiem })),
);

$("expiry-apply").addEventListener("click", () => {
  applied = pickerValue();
  $("expiry-applied").textContent = describe(applied);
  toast(describe(applied), "success");
});

$("expiry-cancel").addEventListener("click", () => {
  if (applied) setPicker(applied);
});

form.addEventListener("change", (e) => {
  if (e.target.name === "status") syncStatus();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  withBusy($("save-btn"), async () => {
    const status = form.elements.status.value;
    const value = applied || pickerValue();
    const expiresAt = status === "available" ? buildExpiry(value.hour, value.minute, value.meridiem) : null;
    await saveAvailability({ status, expiresAt });
    location.href = "availability-updated.html";
  });
});

loadDefaults().catch((error) => toast(error.message, "error"));
