/* Appointment request details – student view rendered in appointment-details.html */
(async () => {
  const helpers = window.FacultyFindAppointments;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "";
  const request = await helpers.getById(id);

  document.title = "Appointment Request · FacultyFind";

  const logo = document.querySelector("[data-logo]");
  if (logo) {
    logo.className = "logo appointment-logo";
    logo.innerHTML = '<img src="images/figma/brand-logo.png" alt="FacultyFind — Find, Check, Connect">';
  }

  const backLink = document.querySelector(".back-link");
  if (backLink) {
    backLink.href = "student-calendar.html";
    backLink.innerHTML = '<span class="appointment-back-arrow" aria-hidden="true">‹</span>Request Details';
  }

  const nav = document.querySelector("nav[data-nav]");
  if (nav) {
    const items = [
      { href: "student-dashboard.html", icon: "home.svg", label: "Home" },
      { href: "faculty-search.html", icon: "search-nav.svg", label: "Search faculty" },
      { href: "student-calendar.html", icon: "calendar.svg", label: "Calendar", active: true },
      { href: "notifications.html", icon: "document.svg", label: "Notifications" },
      { href: "profile.html", icon: "profile.svg", label: "Profile" },
    ];
    nav.className = "bottom-nav appointment-student-nav";
    nav.setAttribute("aria-label", "Main navigation");
    nav.innerHTML = items.map((item) =>
      `<a class="nav-item${item.active ? " active" : ""}" href="${item.href}" aria-label="${item.label}"${
        item.active ? ' aria-current="page"' : ""
      }><img src="images/figma/${item.icon}" alt=""></a>`).join("");
  }

  const actions = $("request-actions");
  if (actions) actions.hidden = true;

  if (!request) {
    $("request-content").innerHTML = '<p class="card empty">This appointment request could not be found.</p>';
    return;
  }

  const status = helpers.statusOf(request);
  const statusLabel = helpers.statusLabel(request);
  const notes = {
    pending: {
      title: "Awaiting faculty approval",
      copy: "Your request has been sent. You will see an update in Notifications once the faculty responds.",
    },
    confirmed: {
      title: "Appointment confirmed",
      copy: "Your consultation is confirmed. Please arrive a few minutes before your scheduled time.",
    },
    declined: {
      title: "Appointment declined",
      copy: "This request was declined. You can book another consultation from the faculty profile.",
    },
  };
  const note = notes[status] || notes.pending;
  const submitted = helpers.relativeTime(request.submittedAt);

  $("request-content").innerHTML = `
    <section class="card appointment-detail-hero">
      <div class="appointment-detail-avatar">
        <img src="images/figma/profile.svg" alt="">
      </div>
      <div class="appointment-detail-copy">
        <h2>${helpers.escapeHtml(request.faculty)}</h2>
        <p>${helpers.escapeHtml(request.facultyDepartment || "Faculty")}</p>
      </div>
      <span class="badge badge-${status}">${statusLabel}</span>
    </section>

    <section class="card appointment-status-note appointment-status-${status}">
      <strong>${note.title}</strong>
      <p>${note.copy}</p>
    </section>

    <h2 class="section-title">Appointment Details</h2>
    <section class="card detail-list">
      <div class="detail-item"><h3>Date</h3><p>${helpers.escapeHtml(helpers.formatLongDate(request.date))}</p></div>
      <div class="detail-item"><h3>Time</h3><p>${helpers.escapeHtml(helpers.formatClock(request.time))}</p></div>
      <div class="detail-item"><h3>Purpose</h3><p>${helpers.escapeHtml(request.purpose || "Consultation")}</p></div>
      <div class="detail-item"><h3>Status</h3><p>${statusLabel}</p></div>
      <div class="detail-item"><h3>Request ID</h3><p>${helpers.escapeHtml(request.id)}</p></div>
      <div class="detail-item"><h3>Submitted</h3><p>${helpers.escapeHtml(submitted || "—")}</p></div>
    </section>`;
})().catch((error) => {
  console.error(error);
  const content = document.getElementById("request-content");
  if (content) content.innerHTML = '<p class="card empty">Could not load this appointment request. Please try again.</p>';
});
