/* Student dashboard – live faculty availability and poke delivery. */
(() => {
  const list = document.querySelector(".faculty-list");
  const status = document.querySelector("#status");
  const TIME_ZONE = "Asia/Manila";

  if (!list) return;

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);

  const personAvatar = `
    <div class="avatar avatar-person" aria-hidden="true">
      <svg viewBox="0 0 48 48"><circle cx="24" cy="16" r="9"/><path d="M8 41c0-9 7-14 16-14s16 5 16 14"/></svg>
    </div>`;

  const classAvatar = `
    <div class="avatar avatar-class" aria-hidden="true">
      <svg viewBox="0 0 48 48"><rect x="11" y="7" width="26" height="25" rx="8"/><circle cx="24" cy="18" r="5"/><path d="M15 29c2-5 16-5 18 0M24 32v10m-8-5h16M9 43v-5c0-4 4-6 8-6m22 11v-5c0-4-4-6-8-6"/></svg>
    </div>`;

  const pokeIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V5a2 2 0 0 1 4 0v5-6a2 2 0 0 1 4 0v6-4a2 2 0 0 1 4 0v8c0 4-2 7-6 7h-2c-2 0-3-1-4-3l-3-5a2 2 0 0 1 3-2l2 2"/></svg>`;

  const toMinutes = (value) => {
    const [hours, minutes] = String(value || "").split(":").map(Number);
    return hours * 60 + (minutes || 0);
  };

  const manilaClock = () => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type)?.value;
    return {
      weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday")),
      minutes: Number(part("hour")) * 60 + Number(part("minute")),
    };
  };

  const hasActiveAvailability = (availability) => {
    if (!availability || availability.status !== "available") return false;
    return !availability.expires_at || new Date(availability.expires_at).getTime() > Date.now();
  };

  const statusFor = (facultyId, availability, schedules, clock) => {
    const inClass = schedules.some((schedule) =>
      schedule.faculty_id === facultyId
      && Number(schedule.day_of_week) === clock.weekday
      && clock.minutes >= toMinutes(schedule.start_time)
      && clock.minutes < toMinutes(schedule.end_time));
    if (inClass) return "in-class";
    return hasActiveAvailability(availability) ? "available" : "unavailable";
  };

  const detailsHref = (teacher, state) => {
    const params = new URLSearchParams({
      id: teacher.id,
      status: state,
      from: "home",
      name: teacher.full_name || "Faculty",
      department: teacher.department || "",
    });
    return `faculty-details.html?${params.toString()}`;
  };

  const cardMarkup = (teacher, state, pending) => {
    const name = escapeHtml(teacher.full_name || "Faculty");
    const department = escapeHtml(teacher.department || teacher.position || "Faculty");
    const href = detailsHref(teacher, state);
    const pokeLabel = pending ? "Poke Sent" : "Poke";
    const pokeButton = `
      <button class="poke-button${pending ? " poke-sent" : ""}" type="button"${pending ? " disabled" : ""}>
        ${pokeIcon}<span>${pokeLabel}</span>
      </button>`;

    if (state === "in-class") {
      return `
        <article class="faculty-card student-faculty-card class-card" data-faculty-id="${escapeHtml(teacher.id)}">
          <a class="faculty-summary" href="${escapeHtml(href)}" aria-label="View ${name} details">
            ${classAvatar}
            <div class="faculty-copy">
              <h3>${name}</h3>
              <p>${department}</p>
              <span class="availability-pill in-class">In class</span>
            </div>
          </a>
          ${pokeButton}
          <a class="details-button" href="${escapeHtml(href)}">View Details</a>
        </article>`;
    }

    const stateClass = state === "available" ? "available-card" : "unavailable-card";
    const pillClass = state === "available" ? "availability-pill" : "availability-pill unavailable-pill";
    const label = state === "available" ? "Available" : "Unavailable";
    return `
      <article class="faculty-card student-faculty-card ${stateClass}" data-faculty-id="${escapeHtml(teacher.id)}">
        <a class="faculty-summary" href="${escapeHtml(href)}" aria-label="View ${name} details">
          ${personAvatar}
          <div class="faculty-copy">
            <h3>${name}</h3>
            <p>${department}</p>
            <span class="${pillClass}">${label}</span>
          </div>
          <span class="faculty-arrow" aria-hidden="true">›</span>
        </a>
        <p class="availability-note">Availability confirmed by faculty member.</p>
        ${pokeButton}
      </article>`;
  };

  const sendPoke = async (button) => {
    const card = button.closest(".faculty-card");
    const facultyId = card?.dataset.facultyId;
    if (!facultyId) {
      location.href = "signin.html?role=student";
      return;
    }
    const name = card.querySelector(".faculty-copy h3")?.textContent?.trim() || "faculty";
    button.disabled = true;
    setStatus(`Sending poke to ${name}…`);

    try {
      const client = getSupabaseClient();
      const { data: { session }, error } = await client.auth.getSession();
      if (error) throw error;
      if (!session) {
        location.href = "signin.html?role=student";
        return;
      }

      const metadata = session.user.user_metadata || {};
      const { error: insertError } = await client.from("poke_requests").insert({
        faculty_id: facultyId,
        student_id: session.user.id,
        student_name: metadata.full_name || session.user.email || "Student",
        student_number: metadata.student_id || "",
        course: metadata.program || metadata.department || "",
        purpose: "Quick availability check",
        message: "A student sent a quick poke from the dashboard.",
        status: "pending",
      });
      if (insertError) throw insertError;

      button.querySelector("span").textContent = "Poke Sent";
      button.classList.add("poke-sent");
      setStatus(`Poke sent to ${name}. You'll be notified when they respond.`);
    } catch (error) {
      button.disabled = false;
      setStatus(error.message || "Could not send your poke. Please try again.");
    }
  };

  const bindPokes = () => {
    list.querySelectorAll(".poke-button").forEach((button) => {
      button.addEventListener("click", () => sendPoke(button));
    });
  };

  const load = async () => {
    const client = getSupabaseClient();
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;

    if (!session) {
      bindPokes();
      setStatus("Sign in to see live faculty availability and send a poke.");
      return;
    }

    const [facultyResult, availabilityResult, scheduleResult, pendingResult] = await Promise.all([
      client.from("faculty_directory").select("id, faculty_code, full_name, department, position").order("full_name"),
      client.from("faculty_availability").select("faculty_id, status, expires_at"),
      client.from("class_schedules").select("faculty_id, day_of_week, start_time, end_time"),
      client.from("poke_requests").select("faculty_id").eq("student_id", session.user.id).eq("status", "pending"),
    ]);

    for (const result of [facultyResult, availabilityResult, scheduleResult, pendingResult]) {
      if (result.error) throw result.error;
    }

    const teachers = facultyResult.data || [];
    if (!teachers.length) {
      list.innerHTML = `<p class="empty-results">No faculty members are available yet. Ask an administrator to add faculty accounts.</p>`;
      setStatus("");
      return;
    }

    const availabilityByFaculty = new Map((availabilityResult.data || []).map((row) => [row.faculty_id, row]));
    const schedules = scheduleResult.data || [];
    const pendingFaculty = new Set((pendingResult.data || []).map((row) => row.faculty_id));
    const clock = manilaClock();
    const order = { available: 0, "in-class": 1, unavailable: 2 };
    const cards = teachers
      .map((teacher) => ({
        teacher,
        state: statusFor(teacher.id, availabilityByFaculty.get(teacher.id), schedules, clock),
      }))
      .sort((a, b) => order[a.state] - order[b.state] || (a.teacher.full_name || "").localeCompare(b.teacher.full_name || ""));

    list.innerHTML = cards
      .map(({ teacher, state }) => cardMarkup(teacher, state, pendingFaculty.has(teacher.id)))
      .join("");
    bindPokes();
    setStatus("");
  };

  load().catch((error) => {
    console.error(error);
    setStatus(error.message || "Could not load faculty availability. Please try again.");
    bindPokes();
  });
})();
