export const TEACHING_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function scheduleSummary(classes) {
  const minutes = (time) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  return {
    subjects: new Set(classes.map((item) => item.subject.trim().toLowerCase())).size,
    hours: classes.reduce((total, item) => total + minutes(item.end_time) - minutes(item.start_time), 0) / 60,
  };
}

export function validateSchedule(row) {
  if (!row.subject.trim() || !row.section.trim() || !row.room.trim()) return "Please complete subject, class section, and classroom.";
  if (!Number.isInteger(row.day_of_week) || row.day_of_week < 0 || row.day_of_week > 6) return "Please select a teaching day.";
  if (!/^\d{2}:\d{2}$/.test(row.start_time) || !/^\d{2}:\d{2}$/.test(row.end_time)) return "Please select start and end times.";
  if (row.end_time <= row.start_time) return "End time must be after start time.";
  return "";
}