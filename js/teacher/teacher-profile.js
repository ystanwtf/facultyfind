/* Teacher profile */
import { initLayout, toast, withBusy, showDemoBanner } from "./ui.js";
import { isDemo, requireTeacher, signOut } from "./data.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);

async function render() {
  const t = await requireTeacher();
  $("profile-name").textContent = t.full_name || "Teacher";
  $("profile-status").textContent = (t.status || "active").toUpperCase();
  $("profile-status").className = `badge ${t.status === "inactive" ? "badge-unavailable" : "badge-active"}`;
  $("profile-code").textContent = t.faculty_code || "—";
  $("profile-department").textContent = t.department || "—";
  $("profile-position").textContent = t.position || "—";
  $("profile-email").textContent = t.email || "—";
}

$("settings-btn").addEventListener("click", () => toast("Settings are coming soon."));

$("logout-btn").addEventListener("click", (e) => {
  if (!confirm("Log out of FacultyFind?")) return;
  withBusy(e.currentTarget, signOut);
});

render().catch((error) => toast(error.message, "error"));
