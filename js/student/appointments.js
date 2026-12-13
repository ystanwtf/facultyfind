/* Student appointment requests – shared storage and formatting helpers for
   the request form, calendar, notifications and appointment details screens.
   Signed-in students use the Supabase poke_requests inbox so the selected
   teacher receives the appointment. localStorage stays as the demo/offline
   fallback. */
(() => {
  const STORAGE_KEY = "facultyfind-appointment-requests";
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);

  const read = () => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(stored)) return [];
      return stored.filter((request) =>
        request && request.id && request.faculty && request.date && request.time);
    } catch (error) {
      console.error(error);
      return [];
    }
  };

  const writeLocal = (requests) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  };

  const statusOf = (request) => String(request?.status || "pending").toLowerCase();

  const statusLabel = (request) => {
    const status = statusOf(request);
    return status === "confirmed" ? "Confirmed" : status === "declined" ? "Declined" : "Pending";
  };

  const isUuid = (value) => UUID.test(String(value || ""));

  const parseDate = (value) => {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value || "").slice(0, 10));
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  };

  const parseTime = (value) => {
    const match = /^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AP])M)?$/i.exec(String(value || "").trim());
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (minutes > 59) return null;
    if (match[3]) {
      if (hours > 12) return null;
      const period = match[3].toUpperCase();
      if (hours === 12) hours = 0;
      if (period === "P") hours += 12;
    } else if (hours > 23) {
      return null;
    }
    return hours * 60 + minutes;
  };

  /** "2:30 PM" → "14:30" for a Postgres time column. */
  const to24Hour = (value) => {
    const minutes = parseTime(value);
    if (minutes === null) return "";
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  };

  const dateTime = (request) => {
    const date = parseDate(request?.date);
    const minutes = parseTime(request?.time);
    if (!date || minutes === null) return null;
    date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return date;
  };

  const formatDateLabel = (value) => {
    const date = parseDate(value);
    return date
      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date)
      : "Date not set";
  };

  const formatLongDate = (value) => {
    const date = parseDate(value);
    return date
      ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date)
      : "Date not set";
  };

  const formatClock = (value) => {
    const minutes = parseTime(value);
    if (minutes === null) return value || "Time not set";
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return `${hours % 12 || 12}:${String(remainder).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
  };

  const relativeTime = (value) => {
    const timestamp = new Date(value || "").getTime();
    if (!Number.isFinite(timestamp)) return "";
    const minutes = Math.floor((Date.now() - timestamp) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(timestamp));
  };

  const requestHref = (request) =>
    `appointment-details.html?type=appointment&id=${encodeURIComponent(request.id)}`;

  /* ------------------------------------------------------------
   * Supabase-backed storage
   * ------------------------------------------------------------ */
  const client = () => {
    try {
      return getSupabaseClient();
    } catch (error) {
      console.error(error);
      return null;
    }
  };

  const sessionUser = async () => {
    const supabaseClient = client();
    if (!supabaseClient) return null;
    const { data: { session } } = await supabaseClient.auth.getSession();
    return session ? session.user : null;
  };

  let directoryPromise = null;
  const facultyDirectory = () => {
    if (directoryPromise) return directoryPromise;
    directoryPromise = (async () => {
      const supabaseClient = client();
      if (!supabaseClient) return new Map();
      const { data, error } = await supabaseClient
        .from("faculty_directory")
        .select("id, faculty_code, full_name, department, position");
      if (error) {
        console.error(error);
        return new Map();
      }
      return new Map((data || []).map((teacher) => [teacher.id, teacher]));
    })();
    return directoryPromise;
  };

  const fromRemote = (row, directory) => {
    const teacher = directory.get(row.faculty_id) || {};
    return {
      id: row.id,
      faculty: teacher.full_name || "Faculty",
      facultyId: row.faculty_id,
      facultyDepartment: teacher.department || "",
      facultyPosition: teacher.position || "",
      facultyCode: teacher.faculty_code || "",
      date: row.appointment_date || "",
      time: String(row.appointment_time || "").slice(0, 5),
      purpose: row.purpose || "Consultation",
      message: row.message || "",
      status: row.status,
      submittedAt: row.created_at,
      respondedAt: row.responded_at || null,
      declineReason: row.decline_reason || "",
      studentId: row.student_id || "",
      source: "supabase",
    };
  };

  const fetchRemote = async (user) => {
    const supabaseClient = client();
    if (!supabaseClient || !user) return null;
    const [{ data, error }, directory] = await Promise.all([
      supabaseClient
        .from("poke_requests")
        .select("*")
        .eq("student_id", user.id)
        .eq("request_type", "appointment")
        .order("created_at", { ascending: false }),
      facultyDirectory(),
    ]);
    if (error) throw error;
    return (data || []).map((row) => fromRemote(row, directory));
  };

  /** Requests that belong to the signed-in student. Falls back to local demo
      records only when there is no remote connection. */
  const mine = async () => {
    try {
      const user = await sessionUser();
      if (!user) return read();
      const remote = await fetchRemote(user);
      if (remote) return remote;
    } catch (error) {
      console.error(error);
    }
    return read();
  };

  /** Loads one appointment by Supabase UUID, with legacy local IDs still supported. */
  const getById = async (id) => {
    if (!id) return null;
    try {
      const user = await sessionUser();
      if (user && isUuid(id)) {
        const supabaseClient = client();
        const [{ data, error }, directory] = await Promise.all([
          supabaseClient
            .from("poke_requests")
            .select("*")
            .eq("id", id)
            .eq("student_id", user.id)
            .eq("request_type", "appointment")
            .maybeSingle(),
          facultyDirectory(),
        ]);
        if (error) throw error;
        if (data) return fromRemote(data, directory);
      }
    } catch (error) {
      console.error(error);
    }
    return read().find((request) => request.id === id) || null;
  };

  /** Creates a real appointment request for the selected teacher. */
  const submit = async ({ facultyId, faculty, facultyDepartment, date, time, purpose, message }) => {
    if (!date) throw new Error("Please select an appointment date.");
    if (!time) throw new Error("Please select an appointment time.");

    const user = await sessionUser();
    if (!user) {
      // A real faculty link can only deliver the request through Supabase.
      // Keep the local sample flow only when no real faculty was selected.
      if (isUuid(facultyId)) {
        const error = new Error("Sign in as a student to send this appointment request to the teacher.");
        error.code = "SIGN_IN_REQUIRED";
        throw error;
      }
      const requests = read();
      const highestId = requests.reduce((highest, request) => {
        const match = /^APP-(\d+)$/.exec(String(request.id || ""));
        return match ? Math.max(highest, Number(match[1])) : highest;
      }, 0);
      const request = {
        id: `APP-${String(highestId + 1).padStart(3, "0")}`,
        faculty: faculty || "Faculty",
        facultyId: facultyId || "",
        facultyDepartment: facultyDepartment || "",
        date,
        time,
        purpose: purpose || "Academic Consultation",
        message: message || "",
        status: "pending",
        submittedAt: new Date().toISOString(),
      };
      requests.push(request);
      writeLocal(requests);
      return request;
    }

    if (!facultyId || !isUuid(facultyId)) {
      throw new Error("Choose a faculty member from Search first, then book the appointment.");
    }

    const metadata = user.user_metadata || {};
    const supabaseClient = client();
    const row = {
      faculty_id: facultyId,
      student_id: user.id,
      student_name: metadata.full_name || user.email || "Student",
      student_number: metadata.student_id || "",
      course: metadata.program || metadata.department || "",
      purpose: purpose || "Academic Consultation",
      message: message || null,
      request_type: "appointment",
      appointment_date: date,
      appointment_time: to24Hour(time),
      status: "pending",
    };
    const { data, error } = await supabaseClient
      .from("poke_requests")
      .insert(row)
      .select("id")
      .single();
    if (error) throw error;

    return {
      id: data.id,
      faculty: faculty || "Faculty",
      facultyId,
      facultyDepartment: facultyDepartment || "",
      date,
      time,
      purpose: row.purpose,
      message: row.message,
      status: "pending",
      submittedAt: new Date().toISOString(),
      source: "supabase",
    };
  };

  window.FacultyFindAppointments = {
    STORAGE_KEY,
    escapeHtml,
    read,
    mine,
    getById,
    submit,
    statusOf,
    statusLabel,
    isUuid,
    to24Hour,
    parseDate,
    parseTime,
    dateTime,
    formatDateLabel,
    formatLongDate,
    formatClock,
    relativeTime,
    requestHref,
  };
})();
