const role = new URLSearchParams(location.search).get("role") === "teacher" ? "teacher" : "student";
const status = document.querySelector("#status");
const showError = (error) => {
  if (status) status.textContent = error.message || String(error);
};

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
      calendar: accountType === "teacher" ? "teacher-dashboard.html#calendar-heading" : "student-dashboard.html#availability-title",
      requests: accountType === "teacher" ? "teacher-dashboard.html#request-card" : "poke-requests.html",
      poke: accountType === "teacher" ? "teacher-dashboard.html#request-card" : "poke-requests.html",
    };
    routeLinks.forEach((link) => {
      if (routes[link.dataset.navRoute]) link.href = routes[link.dataset.navRoute];
    });
  }).catch(showError);
}

const loginTitle = document.querySelector("#login-title");
if (loginTitle) {
  loginTitle.textContent = role === "teacher" ? "TEACHER LOGIN" : "STUDENT LOGIN";
}

const signupTitle = document.querySelector("#signup-title");
if (signupTitle) {
  signupTitle.textContent = role === "teacher" ? "Create Teacher Account" : "Create Student Account";
}

const teacherFields = document.querySelector("#teacher-fields");
const studentFields = document.querySelector("#student-fields");
if (teacherFields && studentFields) {
  teacherFields.hidden = role !== "teacher";
  studentFields.hidden = role === "teacher";
  teacherFields.querySelectorAll("input,select").forEach((element) => {
    element.required = role === "teacher";
  });
  studentFields.querySelectorAll("input,select").forEach((element) => {
    element.required = role !== "teacher";
  });
}

const signupLink = document.querySelector("#signup-link");
if (signupLink) signupLink.href = "signup.html?role=" + role;

const signupPrompt = document.querySelector(".signup-prompt");
if (signupPrompt && role === "teacher") {
  signupPrompt.textContent = "Teacher accounts are provided by your administrator.";
}

const signinLink = document.querySelector("#signin-link");
if (signinLink) signinLink.href = "signin.html?role=" + role;

document.querySelectorAll("[data-toggle-password]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.togglePassword);
    input.type = input.type === "password" ? "text" : "password";
  });
});

const login = document.querySelector("#signin-form");
if (login) {
  login.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Signing in…";

    try {
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        email: document.querySelector("#email").value.trim(),
        password: document.querySelector("#password").value,
      });
      if (error) throw error;

      const accountType = data.user.user_metadata?.account_type;
      if (accountType !== role) {
        await getSupabaseClient().auth.signOut();
        throw new Error("Account does not exist.");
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
    programSelect.querySelectorAll("optgroup").forEach((group) => {
      group.hidden = group.dataset.school !== schoolSelect.value;
    });
  };

  schoolSelect.addEventListener("change", filterPrograms);
  filterPrograms();
}

const signup = document.querySelector("#signup-form");
if (signup && role === "teacher") {
  location.replace("signin.html?role=teacher");
} else if (signup) {
  signup.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Creating account…";

    try {
      const password = document.querySelector("#password").value;
      if (password !== document.querySelector("#confirm-password").value) {
        throw new Error("Passwords do not match.");
      }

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

      const { data, error } = await getSupabaseClient().auth.signUp({
        email: document.querySelector("#email").value.trim(),
        password,
        options: {
          data: metadata,
          emailRedirectTo: new URL("verify.html", location.href).href,
        },
      });
      if (error) throw error;

      status.textContent = data.session
        ? "Account created."
        : "Account created. Check your email for a confirmation link.";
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
      const redirectTo = new URL("reset-password.html?role=" + role, location.href).href;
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
  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Updating password…";

    try {
      const password = document.querySelector("#new-password").value;
      if (password !== document.querySelector("#confirm-new-password").value) {
        throw new Error("Passwords do not match.");
      }

      const client = getSupabaseClient();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;

      status.textContent = "Password updated. Returning to log in…";
      await client.auth.signOut();
      setTimeout(() => (location.href = "signin.html?role=" + role), 1400);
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
          verifyMessage.textContent = "Your email is verified. You can now sign in.";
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
