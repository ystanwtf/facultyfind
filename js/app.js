const requestedRole = new URLSearchParams(location.search).get("role");
const isAdminLoginPage = location.pathname.toLowerCase().endsWith("/admin-login.html");
const role = isAdminLoginPage ? "admin" : ["student", "teacher", "admin"].includes(requestedRole) ? requestedRole : "student";
const adminLoginEmail = "christianpaul101720@gmail.com";
const status = document.querySelector("#status");
const showError = (error) => {
  if (status) status.textContent = error.message || String(error);
};

// Preferences and the local activity log are shared by both admin Settings
// screens. The reduced-motion choice is applied as a document attribute so
// every admin screen honours it, while the activity log stays on this device.
const facultyFindAdminSettings = (() => {
  const reduceMotionKey = "facultyfind-admin-reduce-motion";
  const activityKey = "facultyfind-admin-activity";

  const readStorage = (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };

  const writeStorage = (key, value) => {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };

  const removeStorage = (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch { /* storage can be unavailable in private browsing */ }
  };

  const storedPreference = readStorage(reduceMotionKey);
  if (storedPreference === "true" || storedPreference === "false") {
    document.documentElement.dataset.reduceMotion = storedPreference;
  }

  const getReduceMotion = () => {
    const stored = readStorage(reduceMotionKey);
    if (stored === "true") return true;
    if (stored === "false") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
  };

  const setReduceMotion = (enabled) => {
    const value = Boolean(enabled);
    document.documentElement.dataset.reduceMotion = value ? "true" : "false";
    writeStorage(reduceMotionKey, String(value));
    window.dispatchEvent(new CustomEvent("facultyfind:reduce-motion", { detail: value }));
  };

  const readActivity = () => {
    const stored = readStorage(activityKey);
    if (!stored) return [];
    try {
      const entries = JSON.parse(stored);
      if (!Array.isArray(entries)) return [];
      return entries.filter((entry) => entry && typeof entry.message === "string" && typeof entry.at === "string");
    } catch {
      return [];
    }
  };

  const addActivity = (message) => {
    if (!message) return;
    const entries = readActivity();
    entries.unshift({ message: String(message), at: new Date().toISOString() });
    writeStorage(activityKey, JSON.stringify(entries.slice(0, 20)));
  };

  const clearActivity = () => removeStorage(activityKey);

  return {
    getReduceMotion,
    setReduceMotion,
    activity: {
      add: addActivity,
      list: readActivity,
      clear: clearActivity,
    },
  };
})();
window.facultyFindSettings = facultyFindAdminSettings;

const userGreeting = document.querySelector("[data-user-greeting]");
if (userGreeting) {
  let fullName = "";
  const updateGreeting = () => {
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    userGreeting.textContent = fullName ? `${greeting}, ${fullName}!` : `${greeting}!`;
  };

  updateGreeting();
  window.setInterval(updateGreeting, 60_000);
  getSupabaseClient().auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    fullName = data.session?.user.user_metadata?.full_name?.trim().split(/\s+/)[0] || "";
    updateGreeting();
  }).catch(showError);
}

const routeLinks = document.querySelectorAll("[data-nav-route]");
if (routeLinks.length) {
  getSupabaseClient().auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    const accountType = data.session?.user.user_metadata?.account_type;
    const dashboard = accountType === "teacher" ? "teacher-dashboard.html" : "student-dashboard.html";
    const routes = {
      home: dashboard,
      calendar: accountType === "teacher" ? "teacher-dashboard.html#calendar-heading" : "student-calendar.html",
      requests: accountType === "teacher" ? "teacher-dashboard.html#request-card" : "my-pokes.html",
      poke: accountType === "teacher" ? "teacher-dashboard.html#request-card" : "my-pokes.html",
    };
    routeLinks.forEach((link) => {
      if (routes[link.dataset.navRoute]) link.href = routes[link.dataset.navRoute];
    });
  }).catch(showError);
}

const loginTitle = document.querySelector("#login-title");
if (loginTitle) {
  loginTitle.textContent = role === "admin" ? "ADMINISTRATOR LOGIN" : role === "teacher" ? "TEACHER LOGIN" : "STUDENT LOGIN";
}

const loginScreen = document.querySelector(".scenic-screen");
if (loginScreen) {
  loginScreen.classList.add(role === "teacher" ? "teacher-login-screen" : "student-login-screen");
}

const loginIdentifierInput = document.querySelector("#email");
const isSigninPage = Boolean(document.querySelector("#signin-form"));

// Teachers cannot create their own accounts or reset their own passwords.
// Their accounts and password changes are managed by an administrator.
if (isSigninPage && role === "teacher") {
  document.querySelector(".forgot-row")?.remove();
  document.querySelector(".signup-prompt")?.remove();
}

if (loginIdentifierInput && isSigninPage && role !== "admin") {
  loginIdentifierInput.type = "text";
  loginIdentifierInput.autocomplete = "username";
  loginIdentifierInput.placeholder = role === "teacher" ? "Faculty ID" : "Student ID / Email";
}
if (loginIdentifierInput && isSigninPage && role === "admin") {
  loginIdentifierInput.placeholder = "Admin username or email";
}

const signupTitle = document.querySelector("#signup-title");
if (signupTitle) {
  signupTitle.textContent = role === "teacher" ? "Create Teacher Account" : "Create Student Account";
}

const teacherFields = document.querySelector("#teacher-fields");
const studentFields = document.querySelector("#student-fields");
const teacherDetails = document.querySelector("#teacher-details");
const studentDetails = document.querySelector("#student-details");
if (teacherFields && studentFields && teacherDetails && studentDetails) {
  [teacherFields, teacherDetails].forEach((group) => {
    group.hidden = role !== "teacher";
    group.querySelectorAll("input,select").forEach((element) => {
      element.required = role === "teacher";
    });
  });
  [studentFields, studentDetails].forEach((group) => {
    group.hidden = role === "teacher";
    group.querySelectorAll("input,select").forEach((element) => {
      element.required = role !== "teacher";
    });
  });
}

const signupLink = document.querySelector("#signup-link");
if (signupLink) signupLink.href = "signup.html?role=" + role;

const signinLink = document.querySelector("#signin-link");
if (signinLink) signinLink.href = "signin.html?role=" + role;

document.querySelectorAll("[data-toggle-password]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.togglePassword);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    button.setAttribute("aria-pressed", String(show));
  });
});

const login = document.querySelector("#signin-form");
if (login) {
  login.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Signing in…";

    try {
      const loginIdentifier = document.querySelector("#email").value.trim();
      const password = document.querySelector("#password").value;
      const client = getSupabaseClient();
      let data;
      let error;
      if (role !== "admin" && !loginIdentifier.includes("@")) {
        const { data: result, error: lookupError } = await client.functions.invoke("admin-users", {
          body: { action: "signin_with_id", account_type: role, account_id: loginIdentifier, password },
        });
        if (lookupError) throw new Error("Invalid ID or password.");
        const sessionResult = await client.auth.setSession(result.session);
        data = sessionResult.data;
        error = sessionResult.error;
      } else {
        const loginEmail = role === "admin" && loginIdentifier.toLowerCase() === "admin"
          ? adminLoginEmail
          : loginIdentifier;
        const signInResult = await client.auth.signInWithPassword({ email: loginEmail, password });
        data = signInResult.data;
        error = signInResult.error;
      }
      if (error) throw error;

      const accountType = role === "admin"
        ? data.user.app_metadata?.account_type || data.user.app_metadata?.role
        : data.user.user_metadata?.account_type;
      const normalizedAccountType = String(accountType || "").toLowerCase();
      const accountMatchesRole = role === "admin"
        ? ["admin", "administrator"].includes(normalizedAccountType)
          || data.user.email?.toLowerCase() === adminLoginEmail
        : accountType === role;
      if (!accountMatchesRole) {
        await getSupabaseClient().auth.signOut();
        throw new Error(role === "admin" ? "This account is not authorized for administrator access." : "Account does not exist.");
      }

      if (role === "admin") {
        location.href = "admin-dashboard.html";
        return;
      }
      location.href = role === "teacher" ? "teacher-dashboard.html" : "student-dashboard.html";
    } catch (error) {
      showError(error);
    }
  });
}

const schoolSelect = document.querySelector("#student-department");
const programSelect = document.querySelector("#program");
if (schoolSelect && programSelect) {
  const filterPrograms = () => {
    programSelect.value = "";
    programSelect.disabled = !schoolSelect.value;
    programSelect.querySelectorAll("option[data-school]").forEach((option) => {
      const show = option.dataset.school === schoolSelect.value;
      option.hidden = !show;
      option.disabled = !show;
    });
  };

  schoolSelect.addEventListener("change", filterPrograms);
  filterPrograms();
}

const signup = document.querySelector("#signup-form");
if (signup && role === "teacher") {
  // Only administrators create teacher accounts.
  location.replace("signin.html?role=teacher");
} else if (signup && role === "admin") {
  location.replace("admin-login.html");
} else if (signup) {
  signup.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Creating account…";

    try {
      const duplicateEmailMessage = "This email is already registered and can't be used for another account. Log in to the existing account or use a different email.";
      const password = document.querySelector("#password").value;

      const metadata = {
        full_name: document.querySelector("#full-name").value.trim(),
        account_type: role,
      };
      if (role === "teacher") {
        Object.assign(metadata, {
          faculty_id: document.querySelector("#account-id").value.trim(),
          department: document.querySelector("#teacher-department").value,
          position: document.querySelector("#position").value.trim(),
        });
      } else {
        Object.assign(metadata, {
          student_id: document.querySelector("#account-id-student").value.trim(),
          department: document.querySelector("#student-department").value,
          school: document.querySelector("#student-department").selectedOptions[0].textContent,
          program: document.querySelector("#program").value,
          year_level: document.querySelector("#year-level").value,
        });
      }

      const client = getSupabaseClient();
      const email = document.querySelector("#email").value.trim().toLowerCase();
      const { data: preflight, error: preflightError } = await client.functions.invoke("admin-users", {
        body: { action: "check_signup", email },
      });
      // The preflight is a duplicate-email convenience check. If it is
      // unavailable (for example, when testing over a LAN address that is not
      // the configured app origin), let Auth and the database trigger decide.
      if (!preflightError && preflight?.exists) {
        throw new Error(duplicateEmailMessage);
      }

      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: metadata,
          emailRedirectTo: new URL("verify.html", location.href).href,
        },
      });
      if (error) {
        // The auth.users trigger is the final guard against simultaneous
        // signups. Check the claim table to show a useful duplicate message.
        const { data: claimCheck, error: claimCheckError } = await client.functions.invoke("admin-users", {
          body: { action: "check_signup", email },
        });
        if (!claimCheckError && claimCheck?.exists) throw new Error(duplicateEmailMessage);
        throw error;
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error(duplicateEmailMessage);
      }

      // Student signup always hands off to the login screen. Clear the
      // automatic session first so the user signs in with the new credentials.
      await client.auth.signOut().catch(() => {});
      const signInRole = role === "teacher" ? "teacher" : "student";
      status.textContent = "Account created. Redirecting to sign in…";
      window.setTimeout(() => {
        location.replace(`signin.html?role=${signInRole}`);
      }, 900);
    } catch (error) {
      showError(error);
    }
  });
}

const forgotLink = document.querySelector("#forgot-link");
if (forgotLink) forgotLink.href = "forgot-password.html?role=" + role;

document.querySelectorAll("#close-link,#back-login").forEach((link) => {
  link.href = "signin.html?role=" + role;
});

const forgotForm = document.querySelector("#forgot-form");
if (forgotForm) {
  forgotForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Sending reset link…";

    try {
      const email = document.querySelector("#reset-email").value.trim();
      const redirectTo = new URL("reset-password.html?role=" + role + "&type=recovery", location.href).href;
      const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      status.textContent = "If an account exists for that email, a password reset link has been sent.";
    } catch (error) {
      showError(error);
    }
  });
}

const resetForm = document.querySelector("#reset-password-form");
if (resetForm) {
  const resetQuery = new URLSearchParams(location.search);
  const resetHash = new URLSearchParams(location.hash.slice(1));
  const linkError = resetQuery.get("link_error") || resetHash.get("error") || resetHash.get("error_code");
  const hadCallbackTokens = ["access_token", "refresh_token", "code"].some((key) => resetHash.has(key));
  const resetPrompt = document.querySelector("#reset-prompt");
  const resetHelp = document.querySelector("#reset-help");
  const resetFields = Array.from(resetForm.elements);
  let activeRole = ["student", "teacher", "admin"].includes(requestedRole) ? requestedRole : "";

  const updateResetLinks = () => {
    const loginHref = activeRole ? "signin.html?role=" + activeRole : "index.html";
    document.querySelectorAll("#close-link,#back-login").forEach((link) => {
      link.href = loginHref;
    });
    const helpLink = document.querySelector("#reset-help-link");
    if (helpLink) helpLink.href = "forgot-password.html?role=" + (activeRole || "student");
  };

  const setResetFormEnabled = (enabled, hide = false) => {
    resetFields.forEach((field) => {
      field.disabled = !enabled;
    });
    resetForm.hidden = hide;
  };

  const showResetLinkProblem = (message) => {
    setResetFormEnabled(false, true);
    if (resetPrompt) resetPrompt.textContent = message;
    if (resetHelp) resetHelp.hidden = false;
    status.textContent = "";
  };

  updateResetLinks();
  setResetFormEnabled(false);
  status.textContent = "Checking your link…";

  let resetClient = null;
  try {
    resetClient = getSupabaseClient();
  } catch (error) {
    showResetLinkProblem("We couldn't connect to the password service. Check your connection and open the link again.");
  }

  if (resetClient) {
    // Creating the client on page load lets Supabase read the invite or
    // recovery token from the URL before the form is submitted.
    resetClient.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (!data.session) {
        showResetLinkProblem(
          linkError || hadCallbackTokens
            ? "This invitation or reset link is invalid or has expired. Ask your administrator to resend it, or request a new link below."
            : "Open the invitation or password reset link from your email to choose a new password."
        );
        return;
      }
      const metadataRole = data.session.user.user_metadata?.account_type;
      if (["student", "teacher"].includes(metadataRole)) {
        activeRole = metadataRole;
        updateResetLinks();
      }
      if (resetPrompt) resetPrompt.textContent = "Choose a new password for your account.";
      setResetFormEnabled(true);
      status.textContent = "";
    }).catch((error) => {
      showResetLinkProblem(error.message || "We couldn't verify this link. Open the invitation link from your email again.");
    });
  }

  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Updating password…";

    try {
      const password = document.querySelector("#new-password").value;
      if (password !== document.querySelector("#confirm-new-password").value) {
        throw new Error("Passwords do not match.");
      }

      const client = resetClient || getSupabaseClient();
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      const session = sessionData.session;
      if (!session) {
        throw new Error("This link is no longer valid. Open the invitation link from your email again or request a new one.");
      }

      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;

      const metadataRole = session.user.user_metadata?.account_type;
      const signInRole = ["student", "teacher"].includes(metadataRole) ? metadataRole : activeRole || "student";
      status.textContent = "Password updated. Returning to log in…";
      await client.auth.signOut();
      setTimeout(() => (location.href = "signin.html?role=" + signInRole), 1400);
    } catch (error) {
      showError(error);
    }
  });
}

const verifyTitle = document.querySelector("#verify-title");
const verifyMessage = document.querySelector("#verify-message");
if (verifyTitle && verifyMessage) {
  try {
    getSupabaseClient().auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (data.session) {
          verifyTitle.textContent = "Email confirmed";
          const metadataRole = data.session.user.user_metadata?.account_type;
          const signInRole = ["student", "teacher"].includes(metadataRole) ? metadataRole : "";
          if (signInRole) {
            verifyMessage.textContent = "Your email is verified. Redirecting to sign in…";
            window.setTimeout(() => {
              location.replace(`signin.html?role=${signInRole}`);
            }, 1200);
          } else {
            verifyMessage.textContent = "Your email is verified. You can now sign in.";
          }
        } else {
          verifyTitle.textContent = "Check your email";
          verifyMessage.textContent = "Open the confirmation link sent to your school email.";
        }
      })
      .catch(showError);
  } catch (error) {
    verifyTitle.textContent = "Setup needed";
    verifyMessage.textContent = error.message;
  }
}

document.querySelectorAll("[data-signout]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      const { error } = await getSupabaseClient().auth.signOut();
      if (error) throw error;
      location.href = "index.html";
    } catch (error) {
      showError(error);
    }
  });
});

// Only one admin notification panel should be open at a time.
const closeAdminPopovers = (except) => {
  document.querySelectorAll(".admin-notification-popover").forEach((popover) => {
    if (popover === except || popover.hidden) return;
    popover.hidden = true;
    const trigger = document.querySelector(`[aria-controls="${popover.id}"]`);
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  });
};

// The notification bell in the admin header opens the pending appointment
// requests instead of being decorative. The panel is shared by every admin
// screen, so the bell behaves the same on lists and detail pages.
(() => {
  const bell = document.querySelector(".admin-app-header .admin-bell");
  if (!bell) return;
  const header = bell.closest(".admin-app-header");
  if (!header) return;

  const panel = document.createElement("section");
  panel.className = "admin-notification-popover";
  panel.id = "admin-notification-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Notifications");
  panel.innerHTML = `
    <div class="admin-notification-head">
      <div>
        <h2>Notifications</h2>
        <p>Pending appointment requests</p>
      </div>
      <button class="admin-notification-close" type="button" aria-label="Close notifications">×</button>
    </div>
    <div class="admin-notification-list" aria-live="polite">
      <p class="admin-notification-empty">Loading notifications…</p>
    </div>
    <a class="admin-notification-footer" href="admin-appointments.html">Open appointment calendar <span aria-hidden="true">→</span></a>
  `;
  header.append(panel);
  bell.setAttribute("aria-haspopup", "dialog");
  bell.setAttribute("aria-controls", panel.id);
  bell.setAttribute("aria-expanded", "false");

  const list = panel.querySelector(".admin-notification-list");
  const closeButton = panel.querySelector(".admin-notification-close");
  let pending = [];
  let loadedAt = 0;
  let loading = null;

  const positionPanel = () => {
    panel.style.top = `${bell.offsetTop + bell.offsetHeight + 8}px`;
    panel.style.right = `${Math.max(0, header.clientWidth - bell.offsetLeft - bell.offsetWidth)}px`;
  };

  const formatWhen = (dateValue, timeValue) => {
    const parts = String(dateValue || "").split("-").map(Number);
    let label = "";
    if (parts.length === 3) {
      const date = new Date(parts[0], parts[1] - 1, parts[2]);
      label = date.toLocaleDateString([], { month: "short", day: "numeric" });
    }
    const time = String(timeValue || "").match(/^(\d{1,2}):(\d{2})/);
    if (time) {
      let hours = Number(time[1]);
      const suffix = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
      label = `${label ? `${label} · ` : ""}${hours}:${time[2]} ${suffix}`;
    }
    return label;
  };

  const renderNotifications = () => {
    list.innerHTML = "";
    if (!pending.length) {
      const empty = document.createElement("p");
      empty.className = "admin-notification-empty";
      empty.textContent = "You're all caught up. No pending appointment requests.";
      list.append(empty);
      bell.classList.remove("has-notifications");
      bell.setAttribute("aria-label", "Notifications");
      return;
    }

    pending.slice(0, 8).forEach((request) => {
      const link = document.createElement("a");
      link.className = "admin-notification-item";
      link.href = "admin-appointments.html";

      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = request.student_name || "Student";
      const purpose = document.createElement("small");
      purpose.textContent = request.purpose || "Appointment request";
      copy.append(title, purpose);

      const when = document.createElement("time");
      when.textContent = formatWhen(request.appointment_date, request.appointment_time);

      link.append(copy, when);
      link.addEventListener("click", () => closePanel());
      list.append(link);
    });

    bell.classList.add("has-notifications");
    bell.setAttribute("aria-label", `Notifications (${pending.length} pending)`);
  };

  const loadNotifications = async (force = false) => {
    if (!force && Date.now() - loadedAt < 60_000) return;
    if (loading) return loading;
    loading = (async () => {
      try {
        const client = getSupabaseClient();
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) return;
        const { data, error } = await client
          .from("poke_requests")
          .select("id, student_name, purpose, appointment_date, appointment_time, status, request_type")
          .eq("request_type", "appointment")
          .eq("status", "pending")
          .order("appointment_date", { ascending: true })
          .order("appointment_time", { ascending: true })
          .limit(8);
        if (error) throw error;
        pending = data || [];
        loadedAt = Date.now();
        renderNotifications();
      } catch (error) {
        // The bell is secondary; never block the admin screen when data is offline.
        console.warn("Could not load admin notifications.", error);
        list.innerHTML = '<p class="admin-notification-empty">Could not load notifications. Open the appointment calendar instead.</p>';
        bell.classList.remove("has-notifications");
        bell.setAttribute("aria-label", "Notifications");
      } finally {
        loading = null;
      }
    })();
    return loading;
  };

  const openPanel = () => {
    closeAdminPopovers(panel);
    positionPanel();
    panel.hidden = false;
    bell.setAttribute("aria-expanded", "true");
    loadNotifications(true);
    closeButton.focus({ preventScroll: true });
  };

  const closePanel = (returnFocus = false) => {
    if (panel.hidden) return;
    panel.hidden = true;
    bell.setAttribute("aria-expanded", "false");
    if (returnFocus) bell.focus({ preventScroll: true });
  };

  bell.addEventListener("click", (event) => {
    event.stopPropagation();
    if (panel.hidden) openPanel();
    else closePanel(true);
  });

  closeButton.addEventListener("click", () => closePanel(true));

  document.addEventListener("click", (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !bell.contains(event.target)) {
      closePanel();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      closePanel(true);
    }
  });

  window.addEventListener("resize", () => {
    if (!panel.hidden) positionPanel();
  });

  loadNotifications();
})();

// Administrators can set a new password for a managed student or faculty
// account from its detail screen. The dialog is shared so both account types
// use the same validation, focus handling, and server error messages.
(() => {
  if (!document.querySelector(".admin-app-screen")) return;

  const dialog = document.createElement("dialog");
  dialog.className = "admin-password-dialog";
  dialog.id = "admin-password-dialog";
  dialog.setAttribute("aria-labelledby", "admin-password-title");
  dialog.setAttribute("aria-describedby", "admin-password-subtitle");
  dialog.innerHTML = `
    <div class="admin-password-sheet">
      <header class="admin-password-head">
        <div>
          <h2 id="admin-password-title">Change Password</h2>
          <p id="admin-password-subtitle">Set a new password for <strong class="admin-password-name">this account</strong>.</p>
        </div>
        <button class="admin-password-close" type="button" aria-label="Close change password">&times;</button>
      </header>
      <form class="admin-password-form">
        <label class="admin-password-field">
          <span>New Password</span>
          <span class="admin-password-input">
            <input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="At least 8 characters" required>
            <button class="admin-password-toggle" type="button" data-password-toggle="password" aria-label="Show new password" aria-pressed="false">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>
            </button>
          </span>
        </label>
        <label class="admin-password-field">
          <span>Confirm New Password</span>
          <span class="admin-password-input">
            <input name="confirm_password" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="Re-enter new password" required>
            <button class="admin-password-toggle" type="button" data-password-toggle="confirm_password" aria-label="Show confirm password" aria-pressed="false">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>
            </button>
          </span>
        </label>
        <p class="admin-password-status" role="status" aria-live="polite"></p>
        <div class="admin-password-actions">
          <button class="admin-password-cancel" type="button">Cancel</button>
          <button class="admin-password-submit" type="submit">Update Password</button>
        </div>
      </form>
    </div>
  `;
  document.body.append(dialog);

  const form = dialog.querySelector("form");
  const name = dialog.querySelector(".admin-password-name");
  const status = dialog.querySelector(".admin-password-status");
  const submit = dialog.querySelector(".admin-password-submit");
  const cancel = dialog.querySelector(".admin-password-cancel");
  const closeButton = dialog.querySelector(".admin-password-close");
  const inputs = [...form.querySelectorAll("input")];
  const toggles = [...form.querySelectorAll("[data-password-toggle]")];
  let current = null;
  let opener = null;
  let busy = false;
  let closeTimer = 0;

  const setStatus = (message, success = false) => {
    status.textContent = message;
    status.classList.toggle("is-success", success);
  };

  const setBusy = (value) => {
    busy = value;
    inputs.forEach((input) => { input.disabled = value; });
    toggles.forEach((button) => { button.disabled = value; });
    submit.disabled = value;
    cancel.disabled = value;
    closeButton.disabled = value;
  };

  const reset = () => {
    window.clearTimeout(closeTimer);
    form.reset();
    toggles.forEach((button) => {
      const input = form.elements.namedItem(button.dataset.passwordToggle);
      if (input) input.type = "password";
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", button.dataset.passwordToggle === "confirm_password"
        ? "Show confirm password"
        : "Show new password");
      button.classList.remove("is-visible");
    });
    setStatus("");
    setBusy(false);
  };

  const readError = async (error) => {
    try {
      const response = error?.context;
      if (response && typeof response.clone === "function") {
        const details = await response.clone().json();
        if (details?.error) return details.error;
      }
    } catch { /* fall through to the generic message */ }
    return error?.message || "Could not update the password.";
  };

  const open = ({ userId, name: accountName, onSuccess } = {}) => {
    if (!userId) return;
    current = { userId, onSuccess };
    opener = document.activeElement;
    reset();
    name.textContent = accountName || "this account";
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    window.requestAnimationFrame(() => {
      form.elements.namedItem("password")?.focus({ preventScroll: true });
    });
  };

  window.openAdminPasswordDialog = open;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || !current) return;
    const passwordInput = form.elements.namedItem("password");
    const confirmInput = form.elements.namedItem("confirm_password");
    const password = passwordInput?.value || "";
    if (password.length < 8) {
      setStatus("Use at least 8 characters.");
      passwordInput?.focus();
      return;
    }
    if (password !== (confirmInput?.value || "")) {
      setStatus("Passwords do not match.");
      confirmInput?.focus();
      return;
    }

    setBusy(true);
    setStatus("Updating password...");
    try {
      const client = getSupabaseClient();
      const { data, error } = await client.functions.invoke("admin-users", {
        body: { action: "set_password", user_id: current.userId, password },
      });
      if (error) throw new Error(await readError(error));
      if (data?.error) throw new Error(data.error);
      setStatus("Password updated.", true);
      try {
        current.onSuccess?.();
      } catch (callbackError) {
        console.warn("Password updated, but the page could not show confirmation.", callbackError);
      }
      closeTimer = window.setTimeout(() => {
        if (dialog.open) dialog.close();
      }, 900);
    } catch (error) {
      setStatus(error.message || "Could not update the password.");
      setBusy(false);
      passwordInput?.focus();
    }
  });

  toggles.forEach((button) => {
    button.addEventListener("click", () => {
      const input = form.elements.namedItem(button.dataset.passwordToggle);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.classList.toggle("is-visible", show);
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", button.dataset.passwordToggle === "confirm_password"
        ? show ? "Hide confirm password" : "Show confirm password"
        : show ? "Hide new password" : "Show new password");
      input.focus({ preventScroll: true });
    });
  });

  cancel.addEventListener("click", () => {
    if (!busy) dialog.close();
  });
  closeButton.addEventListener("click", () => {
    if (!busy) dialog.close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog && !busy) dialog.close();
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    const returnTo = opener;
    reset();
    current = null;
    opener = null;
    returnTo?.focus({ preventScroll: true });
  });
})();
