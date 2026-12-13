/**
 * FacultyFind – teacher business rules (pure functions, no DOM, no network).
 * All times follow Philippine time (Asia/Manila, UTC+8).
 */
export const TIME_ZONE = "Asia/Manila";
/** Unanswered poke requests are auto-declined at this hour (24h, PH time) on the day they were sent. */
export const AUTO_DECLINE_HOUR = 20;

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Breaks a Date into its Philippine-time parts. */
export function phParts(date) {
  const p = {};
  for (const { type, value } of partsFormatter.formatToParts(new Date(date))) p[type] = value;
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: WEEKDAYS[p.weekday],
    dateKey: `${p.year}-${p.month}-${p.day}`,
  };
}

/** Builds a Date for a Philippine calendar date (YYYY-MM-DD) and time (HH:MM). */
export function phDate(dateKey, time = "00:00") {
  return new Date(`${dateKey}T${time.slice(0, 5)}:00+08:00`);
}

/** "HH:MM[:SS]" → minutes since midnight. */
export function timeToMinutes(time) {
  const [h, m] = String(time).split(":").map(Number);
  return h * 60 + (m || 0);
}

/* ---------------- Poke requests ---------------- */

/**
 * Moment an unanswered request is auto-declined: 8:00 PM PH time on the submission date.
 * Requests sent at or after 8:00 PM get until 8:00 PM the next day.
 */
export function autoDeclineAt(submittedAt) {
  const hh = String(AUTO_DECLINE_HOUR).padStart(2, "0");
  const deadline = phDate(phParts(submittedAt).dateKey, `${hh}:00`);
  return new Date(submittedAt) >= deadline ? new Date(deadline.getTime() + 24 * 60 * 60 * 1000) : deadline;
}

export function isAutoDeclined(request, now = new Date()) {
  return request.status === "pending" && new Date(now) >= autoDeclineAt(request.created_at);
}

/** Status shown to the teacher, taking the automatic 8 PM decline into account. */
export function effectiveRequestStatus(request, now = new Date()) {
  return isAutoDeclined(request, now) ? "declined" : request.status;
}

/* ---------------- Availability ---------------- */

/** True while a manual "available" update has not yet expired. */
export function isAvailabilityActive(availability, now = new Date()) {
  if (!availability || availability.status !== "available") return false;
  if (!availability.expires_at) return true;
  return new Date(now) < new Date(availability.expires_at);
}

/**
 * Expiration chosen in the time picker (12-hour clock, PH time).
 * A time that has already passed today rolls over to tomorrow.
 */
export function buildExpiry(hour12, minute, meridiem, now = new Date()) {
  let hour = Number(hour12) % 12;
  if (meridiem === "PM") hour += 12;
  const today = phParts(now).dateKey;
  const hhmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  let expiry = phDate(today, hhmm);
  if (expiry <= new Date(now)) expiry = new Date(expiry.getTime() + 24 * 60 * 60 * 1000);
  return expiry;
}

/* ---------------- Classes ---------------- */

export function classesForDay(classes, weekday) {
  return classes
    .filter((c) => Number(c.day_of_week) === weekday)
    .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));
}

/** "completed" | "ongoing" | "upcoming" for a class held today. */
export function classStatus(cls, now = new Date()) {
  const { hour, minute } = phParts(now);
  const nowMin = hour * 60 + minute;
  if (nowMin >= timeToMinutes(cls.end_time)) return "completed";
  if (nowMin >= timeToMinutes(cls.start_time)) return "ongoing";
  return "upcoming";
}

export function ongoingClass(classes, now = new Date()) {
  const { weekday } = phParts(now);
  return classesForDay(classes, weekday).find((c) => classStatus(c, now) === "ongoing") || null;
}

/**
 * What students see. A scheduled class always takes priority over a manual update:
 * "in_class" → "available" → "unavailable".
 */
export function studentFacingStatus(availability, classes, now = new Date()) {
  if (ongoingClass(classes, now)) return "in_class";
  return isAvailabilityActive(availability, now) ? "available" : "unavailable";
}
