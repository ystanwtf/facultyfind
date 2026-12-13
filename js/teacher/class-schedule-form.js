import { initLayout, queryParam, withBusy } from "./ui.js";
import { isDemo, getScheduleFaculty, getManagedClasses, saveClass } from "./data.js";
import { validateSchedule } from "./schedule-helpers.js";

export async function initClassForm(mode) {
  initLayout();
  const form = document.getElementById("class-form");
  const error = document.getElementById("form-error");
  const button = document.getElementById("save-schedule");
  const id = queryParam("id");
  let facultyId = queryParam("faculty");
  let ready = false;
  let destination = "teacher-class-schedule.html";
  button.disabled = true;
  try {
    const faculty = await getScheduleFaculty();
    facultyId ||= faculty[0]?.id;
    if (!faculty.some((member) => member.id === facultyId)) throw new Error("Faculty member not found.");
    destination += `?faculty=${encodeURIComponent(facultyId)}`;
    document.getElementById("cancel-link").href = destination;
    if (mode === "edit") {
      const rows = await getManagedClasses(facultyId);
      const row = rows.find((item) => item.id === id);
      if (!row) throw new Error("Class schedule not found. Select a class from the schedule list.");
      for (const key of ["subject", "section", "room", "day_of_week", "start_time", "end_time"]) {
        form.elements.namedItem(key).value = String(row[key] ?? "").slice(0, key.includes("time") ? 5 : undefined);
      }
    }
    ready = true;
    button.disabled = false;
  } catch (issue) {
    error.textContent = issue.message;
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!ready) return;
    const values = new FormData(form);
    const row = {
      subject: String(values.get("subject") || "").trim(),
      section: String(values.get("section") || "").trim(),
      room: String(values.get("room") || "").trim(),
      day_of_week: values.get("day_of_week") === "" ? -1 : Number(values.get("day_of_week")),
      start_time: String(values.get("start_time") || ""),
      end_time: String(values.get("end_time") || ""),
    };
    error.textContent = validateSchedule(row);
    if (error.textContent) return;
    withBusy(button, async () => {
      await saveClass(row, mode === "edit" ? id : null, facultyId);
      location.href = `${destination}&day=${row.day_of_week}&saved=${isDemo ? "demo" : "live"}`;
    });
  });
}