/**
 * FacultyFind – teacher data layer.
 * Every screen reads and writes through these functions.
 * With Supabase configured it talks to your database; otherwise it uses
 * sample data saved in localStorage (demo mode).
 */
import { supabase, isSupabaseConfigured, TABLES, LOGIN_PAGE } from "../supabase-client.js?v=20261126e";
import { effectiveRequestStatus, phParts, phDate } from "./rules.js";

export const isDemo = !isSupabaseConfigured;

/* ============================================================
 * Demo storage
 * ============================================================ */
const DEMO_KEY = "facultyfind-teacher-demo-v1";

function seedDemo() {
  const now = new Date();
  const today = phParts(now).dateKey;
  const at = (time) => phDate(today, time).toISOString();
  return {
    teacher: {
      id: "demo-teacher",
      faculty_code: "FAC-001",
      full_name: "Teacher Name",
      department: "Computer Science",
      position: "Instructor",
      email: "teacher@email.com",
      status: "active",
    },
    availability: {
      faculty_id: "demo-teacher",
      status: "available",
      start_time: at("09:00"),
      expires_at: at("23:00"),
      updated_at: at("09:00"),
    },
    classes: [
      { id: "c1", subject: "Sample Class", room: "Room 204", section: "BSCS-3B", day_of_week: 1, start_time: "09:00", end_time: "10:30" },
      { id: "c2", subject: "Sample Class", room: "Room 105", section: "BSCS-2A", day_of_week: 1, start_time: "13:00", end_time: "14:30" },
      { id: "c3", subject: "Sample Class", room: "Room 201", section: "BSCS-1A", day_of_week: 1, start_time: "15:00", end_time: "16:30" },
      { id: "c4", subject: "Sample Class", room: "Room 105", section: "BSCS-2A", day_of_week: 2, start_time: "13:00", end_time: "14:30" },
      { id: "c5", subject: "Sample Class", room: "Room 204", section: "BSCS-3B", day_of_week: 3, start_time: "09:00", end_time: "10:30" },
      { id: "c6", subject: "Sample Class", room: "Room 105", section: "BSCS-2A", day_of_week: 5, start_time: "13:00", end_time: "14:30" },
      { id: "c7", subject: "Sample Class", room: "Room 204", section: "BSCS-3B", day_of_week: 6, start_time: "09:00", end_time: "10:30" },
      { id: "c8", subject: "Sample Class", room: "Room 105", section: "BSCS-2A", day_of_week: 0, start_time: "13:00", end_time: "14:30" },
    ],
    requests: [
      { id: "r1", student_name: "Student A", student_number: "2026-0001", course: "BSCS-3B", purpose: "Academic consultation", message: "I would like to ask about our upcoming project requirements.", status: "pending", created_at: new Date(now.getTime() - 30 * 60000).toISOString() },
      { id: "r2", student_name: "Student B", student_number: "2026-0002", course: "BSCS-2A", purpose: "Project / Research discussion", message: "Could we review the outline of our research proposal?", status: "pending", created_at: new Date(now.getTime() - 10 * 60000).toISOString() },
      ...["Student C", "Student D", "Student E", "Student F", "Student G"].map((name, i) => ({
        id: `h${i}`, student_name: name, student_number: `2026-00${10 + i}`, course: "BSCS-3B", purpose: "Academic consultation",
        message: "Consultation about class requirements.", status: "confirmed",
        created_at: new Date(now.getTime() - (i + 1) * 86400000).toISOString(),
      })),
      { id: "h9", student_name: "Student H", student_number: "2026-0020", course: "BSCS-1A", purpose: "Grade inquiry", message: "Question about my quiz score.", status: "declined", decline_reason: "Conflicting schedule", created_at: new Date(now.getTime() - 2 * 86400000).toISOString() },
    ],
    events: [
      { id: "e1", title: "Teaching Schedule", category: "Class", event_date: today, start_time: "09:00", end_time: "10:30", location: "Room 204", color: "green" },
      { id: "e2", title: "Department Meeting", category: "Meeting", event_date: today, start_time: "11:00", end_time: "12:00", location: "Faculty Room", color: "amber" },
      { id: "e3", title: "Official Seminar", category: "Seminar", event_date: today, start_time: "14:00", end_time: "16:00", location: "AVR", color: "blue" },
    ],
  };
}

function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_KEY));
    if (saved) return saved;
  } catch {
    /* ignore broken demo data */
  }
  const fresh = seedDemo();
  saveDemo(fresh);
  return fresh;
}

function saveDemo(data) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(data));
}

export function resetDemo() {
  localStorage.removeItem(DEMO_KEY);
}

/* ============================================================
 * Session
 * ============================================================ */
let teacherCache = null;

function fail(error) {
  if (error) throw new Error(error.message);
}

/** Returns the signed-in teacher or redirects to the login page. */
export async function requireTeacher() {
  if (teacherCache) return teacherCache;
  if (isDemo) return (teacherCache = loadDemo().teacher);

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.href = LOGIN_PAGE;
    throw new Error("Not signed in");
  }
  const { data, error } = await supabase.from(TABLES.faculty).select("*").eq("id", session.user.id).maybeSingle();
  fail(error);
  teacherCache = data || { id: session.user.id, full_name: session.user.email, email: session.user.email, status: "active" };
  return teacherCache;
}

export async function signOut() {
  teacherCache = null;
  if (isDemo) {
    resetDemo();
  } else {
    await supabase.auth.signOut();
  }
  location.href = LOGIN_PAGE;
}

/* ============================================================
 * Availability
 * ============================================================ */
export async function getAvailability() {
  const teacher = await requireTeacher();
  if (isDemo) return loadDemo().availability;
  const { data, error } = await supabase.from(TABLES.availability).select("*").eq("faculty_id", teacher.id).maybeSingle();
  fail(error);
  return data;
}

/** Saves the teacher's manual status. expiresAt is a Date or null. */
export async function saveAvailability({ status, expiresAt }) {
  const teacher = await requireTeacher();
  const row = {
    faculty_id: teacher.id,
    status,
    start_time: new Date().toISOString(),
    expires_at: expiresAt ? expiresAt.toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (isDemo) {
    const data = loadDemo();
    data.availability = row;
    saveDemo(data);
    return row;
  }
  const { data, error } = await supabase.from(TABLES.availability).upsert(row, { onConflict: "faculty_id" }).select().single();
  fail(error);
  return data;
}

/* ============================================================
 * Class schedule
 * ============================================================ */
export async function getClasses() {
  const teacher = await requireTeacher();
  if (isDemo) return loadDemo().classes;
  const { data, error } = await supabase.from(TABLES.classes).select("*").eq("faculty_id", teacher.id).order("start_time");
  fail(error);
  return data || [];
}

/** Demo schedule editing; live writes are deliberately held until access is configured. */
export async function saveClass(schedule, id = null, facultyId = null) {
  const teacher = await requireTeacher();
  if (!isDemo) throw new Error("Live schedule editing is not enabled yet. Your existing database allows schedule reads only.");
  const data = loadDemo();
  const row = { ...schedule, faculty_id: facultyId || teacher.id, id: id || crypto.randomUUID() };
  if (id) {
    const index = data.classes.findIndex((item) => item.id === id);
    if (index < 0) throw new Error("Class schedule not found.");
    data.classes[index] = row;
  } else {
    data.classes.push(row);
  }
  saveDemo(data);
  return row;
}

export async function getScheduleFaculty() {
  if (!isDemo) throw new Error("Admin faculty access is not configured yet. Connect your existing admin permissions before using live schedules.");
  return [
    { ...loadDemo().teacher, full_name: "Jake Abogado", department: "Bs in Computer Science" },
    { id: "demo-faculty-2", full_name: "Maria Santos", department: "Information Technology", status: "active" },
  ];
}

export async function getManagedClasses(facultyId) {
  if (!isDemo) throw new Error("Admin schedule access is not configured yet.");
  const data = loadDemo();
  return data.classes.filter((row) => (row.faculty_id || data.teacher.id) === facultyId);
}

/* ============================================================
 * Poke requests
 * ============================================================ */
function withEffectiveStatus(request) {
  return { ...request, status: effectiveRequestStatus(request) };
}

export async function getRequests() {
  const teacher = await requireTeacher();
  let rows;
  if (isDemo) {
    rows = loadDemo().requests;
  } else {
    const { data, error } = await supabase.from(TABLES.requests).select("*").eq("faculty_id", teacher.id).order("created_at", { ascending: false });
    fail(error);
    rows = data || [];
  }
  return rows.map(withEffectiveStatus).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function getRequest(id) {
  const teacher = await requireTeacher();
  if (isDemo) {
    const found = loadDemo().requests.find((r) => r.id === id);
    return found ? withEffectiveStatus(found) : null;
  }
  const { data, error } = await supabase.from(TABLES.requests).select("*").eq("id", id).eq("faculty_id", teacher.id).maybeSingle();
  fail(error);
  return data ? withEffectiveStatus(data) : null;
}

/** status: "confirmed" | "declined". reason is required for declines. */
export async function respondToRequest(id, status, reason = null) {
  const current = await getRequest(id);
  if (!current) throw new Error("Request not found.");
  if (current.status !== "pending") throw new Error(`This request is already ${current.status}.`);

  const patch = { status, decline_reason: status === "declined" ? reason : null, responded_at: new Date().toISOString() };
  if (isDemo) {
    const data = loadDemo();
    Object.assign(data.requests.find((r) => r.id === id), patch);
    saveDemo(data);
    return;
  }
  const { error } = await supabase.from(TABLES.requests).update(patch).eq("id", id).eq("status", "pending");
  fail(error);
}

/* ============================================================
 * Calendar events
 * ============================================================ */
export async function getEvents() {
  const teacher = await requireTeacher();
  if (isDemo) return loadDemo().events;
  const { data, error } = await supabase.from(TABLES.events).select("*").eq("faculty_id", teacher.id).order("event_date").order("start_time");
  fail(error);
  return data || [];
}

export async function addEvent(event) {
  const teacher = await requireTeacher();
  const row = { ...event, faculty_id: teacher.id };
  if (isDemo) {
    const data = loadDemo();
    data.events.push({ ...row, id: `e${Date.now()}` });
    saveDemo(data);
    return row;
  }
  const { data, error } = await supabase.from(TABLES.events).insert(row).select().single();
  fail(error);
  return data;
}
