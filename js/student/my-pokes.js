/* My Poke Requests – read-only history for the signed-in student. */
(() => {
  const list = document.querySelector("#my-pokes-list");
  const status = document.querySelector("#status");
  if (!list) return;

  const countElements = {
    pending: document.querySelector("#my-pokes-pending"),
    confirmed: document.querySelector("#my-pokes-confirmed"),
    declined: document.querySelector("#my-pokes-declined"),
  };

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);

  const formatWhen = (value) => {
    if (!value) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  };

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const render = async () => {
    const client = getSupabaseClient();
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) {
      location.replace("signin.html?role=student");
      return;
    }

    const [requestResult, facultyResult] = await Promise.all([
      client
        .from("poke_requests")
        .select("id, faculty_id, purpose, message, status, decline_reason, created_at, responded_at")
        .eq("student_id", session.user.id)
        .eq("request_type", "poke")
        .order("created_at", { ascending: false }),
      client.from("faculty_directory").select("id, full_name, department"),
    ]);

    if (requestResult.error) throw requestResult.error;
    if (facultyResult.error) throw facultyResult.error;

    const requests = requestResult.data || [];
    const facultyById = new Map((facultyResult.data || []).map((teacher) => [teacher.id, teacher]));
    const counts = { pending: 0, confirmed: 0, declined: 0 };
    requests.forEach((request) => {
      if (counts[request.status] !== undefined) counts[request.status] += 1;
    });
    Object.entries(counts).forEach(([key, value]) => {
      if (countElements[key]) countElements[key].textContent = String(value);
    });

    if (!requests.length) {
      list.innerHTML = `<p class="my-pokes-empty">You haven't poked a faculty member yet. Pick a teacher from your dashboard to get started.</p>`;
      setStatus("");
      return;
    }

    list.innerHTML = requests
      .map((request) => {
        const teacher = facultyById.get(request.faculty_id);
        const teacherName = teacher?.full_name || "Faculty member";
        const department = teacher?.department || "";
        const reason = request.status === "declined" && request.decline_reason
          ? `<p class="my-poke-reason">Reason: ${escapeHtml(request.decline_reason)}</p>`
          : "";
        const response = request.responded_at
          ? ` · Responded ${escapeHtml(formatWhen(request.responded_at))}`
          : "";
        return `
          <article class="my-poke-card">
            <div class="my-poke-head">
              <div>
                <h2>${escapeHtml(teacherName)}</h2>
                ${department ? `<p class="my-poke-purpose">${escapeHtml(department)}</p>` : ""}
              </div>
              <span class="my-poke-badge ${escapeHtml(request.status)}">${escapeHtml(request.status)}</span>
            </div>
            <p class="my-poke-purpose">${escapeHtml(request.purpose || "Availability check")}</p>
            <p class="my-poke-meta">Sent ${escapeHtml(formatWhen(request.created_at))}${response}</p>
            ${reason}
          </article>`;
      })
      .join("");
    setStatus("");
  };

  render().catch((error) => {
    console.error(error);
    list.innerHTML = `<p class="my-pokes-empty">Could not load your poke requests.</p>`;
    setStatus(error.message || "Please try again.");
  });

  window.setInterval(() => {
    render().catch((error) => console.error(error));
  }, 30000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render().catch((error) => console.error(error));
  });
})();
