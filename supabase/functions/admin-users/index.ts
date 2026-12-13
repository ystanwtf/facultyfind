import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function normalizeOrigin(value: string | null | undefined) {
  return String(value || "").trim().replace(/\/$/, "").toLowerCase();
}

// Local preview servers run on loopback or a private LAN address. Allow those
// origins so phone testing keeps working when the router hands out a new IP.
function isLocalAppOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (!["http:", "https:"].includes(url.protocol)) return false;
    const host = url.hostname;
    return host === "localhost"
      || host === "127.0.0.1"
      || /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)
      || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)
      || /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
  } catch {
    return false;
  }
}

// A phone opening an invitation email cannot reach the administrator's
// loopback address. Treat loopback as a last resort for invitation links.
function isLoopbackOrigin(origin: string) {
  try {
    const host = new URL(origin).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

type AuthUser = {
  id: string;
  email?: string;
  created_at?: string;
  email_confirmed_at?: string | null;
  banned_until?: string | null;
  user_metadata?: Record<string, string>;
};

function mapUser(account: AuthUser) {
  const metadata = account.user_metadata || {};
  const accountType = String(metadata.account_type || "").toLowerCase();
  if (!["student", "teacher"].includes(accountType)) return null;
  const verified = Boolean(account.email_confirmed_at);
  const bannedUntil = account.banned_until ? Date.parse(account.banned_until) : 0;
  const suspended = Boolean(bannedUntil && bannedUntil > Date.now());
  return {
    id: account.id,
    full_name: String(metadata.full_name || "").trim(),
    email: account.email || "",
    account_type: accountType,
    account_id: metadata.student_id || metadata.faculty_id || "",
    program: metadata.program || "",
    department: metadata.school || metadata.department || "",
    position: metadata.position || "",
    contact_number: metadata.contact_number || "",
    avatar_url: metadata.avatar_url || "",
    created_at: account.created_at || "",
    verified,
    suspended,
    active: verified && !suspended,
    status: suspended ? "inactive" : verified ? "active" : "pending",
  };
}

const SCHEDULE_COLUMNS = "id, faculty_id, subject, room, section, day_of_week, start_time, end_time, created_at, updated_at";
const SCHEDULE_TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function cleanText(value: unknown) {
  return String(value ?? "").trim();
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) throw new Error("Admin function environment is incomplete.");
    const body = request.method === "POST" ? await request.json() : {};

    // Public signup preflight: the database claim table also enforces this
    // atomically through a trigger on auth.users.
    if (body.action === "check_signup") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return respond({ error: "Enter a valid email address." }, 400);
      }
      const configuredOrigin = Deno.env.get("APP_SITE_URL");
      const requestOrigin = normalizeOrigin(request.headers.get("origin"));
      if (configuredOrigin && requestOrigin !== normalizeOrigin(configuredOrigin) && !isLocalAppOrigin(requestOrigin)) {
        return respond({ error: "Signup email checks must come from the configured app site." }, 403);
      }
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: claim, error } = await admin
        .from("signup_email_claims")
        .select("email_normalized")
        .eq("email_normalized", email)
        .maybeSingle();
      if (error) return respond({ error: error.message }, 500);
      return respond({ exists: Boolean(claim) });
    }

    if (body.action === "signin_with_id") {
      const accountType = String(body.account_type || "").toLowerCase();
      const accountId = String(body.account_id || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!["student", "teacher"].includes(accountType) || !accountId || !password) {
        return respond({ error: "Invalid ID or password." }, 401);
      }
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      let matchedEmail = "";
      for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) return respond({ error: "Invalid ID or password." }, 401);
        const idField = accountType === "teacher" ? "faculty_id" : "student_id";
        const match = data.users.find((account) =>
          String(account.user_metadata?.account_type || "").toLowerCase() === accountType
          && String(account.user_metadata?.[idField] || "").trim().toLowerCase() === accountId
        );
        if (match?.email) { matchedEmail = match.email; break; }
        if (data.users.length < 1000) break;
      }
      if (!matchedEmail) return respond({ error: "Invalid ID or password." }, 401);
      const signInClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await signInClient.auth.signInWithPassword({ email: matchedEmail, password });
      if (error || !data.session) return respond({ error: "Invalid ID or password." }, 401);
      return respond({ session: data.session });
    }

    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return respond({ error: "Sign in as an administrator." }, 401);

    const authClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return respond({ error: "Your session has expired. Sign in again." }, 401);
    const user = authData.user;
    const metadataRole = String(user.app_metadata?.account_type || user.app_metadata?.role || "").toLowerCase();
    const isAdmin = ["admin", "administrator"].includes(metadataRole)
      || user.email?.toLowerCase() === "christianpaul101720@gmail.com";
    if (!isAdmin) return respond({ error: "Administrator access is required." }, 403);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const configuredSiteOrigin = normalizeOrigin(Deno.env.get("APP_SITE_URL"));
    const requestSiteOrigin = normalizeOrigin(request.headers.get("origin"));
    // APP_SITE_URL is the phone-reachable origin (LAN address or public
    // tunnel). Only fall back to the request origin when it is not loopback.
    const siteUrl = [configuredSiteOrigin, requestSiteOrigin]
      .find((origin) => origin && !isLoopbackOrigin(origin))
      || configuredSiteOrigin
      || requestSiteOrigin
      || "http://localhost:5500";
    const inviteRedirect = (accountType: string) =>
      `${siteUrl.replace(/\/$/, "")}/reset-password.html?role=${encodeURIComponent(accountType)}&type=invite`;
    if (request.method === "POST") {
      if (body.action === "resend_invite") {
        const userId = String(body.user_id || "").trim();
        if (!userId) return respond({ error: "A user ID is required." }, 400);
        const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
        const targetUser = targetData?.user;
        if (targetError || !targetUser?.email) return respond({ error: "Account not found." }, 404);
        if (targetUser.email_confirmed_at) return respond({ error: "This account has already verified its email." }, 409);
        const targetType = String(targetUser.user_metadata?.account_type || "").toLowerCase();
        if (!["student", "teacher"].includes(targetType)) {
          return respond({ error: "Only student and faculty invitations can be resent." }, 400);
        }
        const { error: resendError } = await admin.auth.admin.inviteUserByEmail(targetUser.email, {
          redirectTo: inviteRedirect(targetType),
        });
        if (resendError) return respond({ error: resendError.message }, 400);
        return respond({ invited: true, resent: true });
      }
      if (body.action === "set_active") {
        const userId = String(body.user_id || "").trim();
        if (!userId) return respond({ error: "A user ID is required." }, 400);
        const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
        const targetUser = targetData?.user;
        if (targetError || !targetUser) return respond({ error: "Account not found." }, 404);
        const shouldActivate = body.active === true;
        const { data, error } = await admin.auth.admin.updateUserById(userId, {
          ban_duration: shouldActivate ? "none" : "876000h",
        });
        if (error) return respond({ error: error.message }, 400);
        return respond({ updated: true, user: mapUser(data.user as AuthUser) });
      }
      if (body.action === "update_user") {
        const userId = String(body.user_id || "").trim();
        const fullName = String(body.full_name || "").trim();
        const accountId = String(body.account_id || "").trim();
        const program = String(body.program || "").trim();
        const department = typeof body.department === "string" ? body.department.trim() : null;
        const position = typeof body.position === "string" ? body.position.trim() : null;
        const contactNumber = typeof body.contact_number === "string" ? body.contact_number.trim() : null;
        const avatarUrl = typeof body.avatar_url === "string" ? body.avatar_url : null;
        if (!userId || !fullName) return respond({ error: "A user ID and full name are required." }, 400);
        if (avatarUrl && !/^data:image\/(png|jpe?g|webp);base64,/i.test(avatarUrl)) {
          return respond({ error: "The profile photo format is not supported." }, 400);
        }
        const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
        const targetUser = targetData?.user;
        if (targetError || !targetUser) return respond({ error: "Account not found." }, 404);
        const accountType = String(targetUser.user_metadata?.account_type || "").toLowerCase();
        if (!["student", "teacher"].includes(accountType)) {
          return respond({ error: "Only student and faculty accounts can be edited." }, 400);
        }
        const metadata: Record<string, string> = {
          ...(targetUser.user_metadata || {}),
          full_name: fullName,
          account_type: accountType,
        };
        if (accountId) metadata[accountType === "teacher" ? "faculty_id" : "student_id"] = accountId;
        if (program) metadata.program = program;
        if (department !== null) metadata.department = department;
        if (position !== null) metadata.position = position;
        if (contactNumber !== null) metadata.contact_number = contactNumber;
        if (avatarUrl !== null) metadata.avatar_url = avatarUrl;
        const { data, error } = await admin.auth.admin.updateUserById(userId, { user_metadata: metadata });
        if (error) return respond({ error: error.message }, 400);
        if (accountType === "teacher") {
          const facultyChanges: Record<string, string> = { full_name: fullName };
          if (accountId) facultyChanges.faculty_code = accountId;
          if (department !== null) facultyChanges.department = department;
          if (position !== null) facultyChanges.position = position;
          const { error: facultyError } = await admin
            .from("faculty")
            .update(facultyChanges)
            .eq("id", userId);
          if (facultyError) {
            return respond({ error: `Account saved, but the faculty profile could not be updated: ${facultyError.message}` }, 500);
          }
        }
        return respond({ updated: true, user: mapUser(data.user as AuthUser) });
      }
      if (body.action === "delete_orphan_request") {
        const requestId = String(body.request_id || "").trim();
        if (!requestId) return respond({ error: "A request ID is required." }, 400);
        const { data: target, error: targetError } = await admin
          .from("poke_requests")
          .select("id, student_id")
          .eq("id", requestId)
          .maybeSingle();
        if (targetError) return respond({ error: targetError.message }, 400);
        if (!target) return respond({ error: "Request not found." }, 404);
        if (target.student_id) {
          const { data: studentData, error: studentError } = await admin.auth.admin.getUserById(target.student_id);
          if (!studentError && studentData?.user) {
            return respond({ error: "This request belongs to a real account and cannot be removed here." }, 409);
          }
        }
        const { error: deleteError } = await admin.from("poke_requests").delete().eq("id", requestId);
        if (deleteError) return respond({ error: deleteError.message }, 400);
        return respond({ deleted: true, request_id: requestId });
      }
      if (body.action === "set_password") {
        const userId = String(body.user_id || "").trim();
        const password = typeof body.password === "string" ? body.password : "";
        if (!userId) return respond({ error: "A user ID is required." }, 400);
        if (password.length < 8) return respond({ error: "Password must be at least 8 characters." }, 400);
        if (password.length > 128) return respond({ error: "Password must be 128 characters or fewer." }, 400);
        const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
        const targetUser = targetData?.user;
        if (targetError || !targetUser) return respond({ error: "Account not found." }, 404);
        const targetType = String(targetUser.user_metadata?.account_type || "").toLowerCase();
        if (!["student", "teacher"].includes(targetType)) {
          return respond({ error: "Only student and faculty passwords can be changed." }, 400);
        }
        const { data, error } = await admin.auth.admin.updateUserById(userId, { password });
        if (error) return respond({ error: error.message }, 400);
        return respond({ updated: true, user: mapUser(data.user as AuthUser) });
      }
      if (body.action === "list_schedules") {
        const [scheduleResult, facultyResult] = await Promise.all([
          admin
            .from("class_schedules")
            .select(SCHEDULE_COLUMNS)
            .eq("created_by_admin", true)
            .order("day_of_week", { ascending: true })
            .order("start_time", { ascending: true }),
          admin
            .from("faculty")
            .select("id, faculty_code, full_name, department, position, email, status")
            .order("full_name", { ascending: true }),
        ]);
        if (scheduleResult.error) return respond({ error: scheduleResult.error.message }, 500);
        if (facultyResult.error) return respond({ error: facultyResult.error.message }, 500);
        return respond({
          schedules: scheduleResult.data || [],
          faculty: facultyResult.data || [],
        });
      }
      if (body.action === "get_schedule") {
        const scheduleId = cleanText(body.schedule_id);
        if (!scheduleId) return respond({ error: "A schedule ID is required." }, 400);
        const [scheduleResult, facultyResult] = await Promise.all([
          admin
            .from("class_schedules")
            .select(SCHEDULE_COLUMNS)
            .eq("id", scheduleId)
            .eq("created_by_admin", true)
            .maybeSingle(),
          admin
            .from("faculty")
            .select("id, faculty_code, full_name, department, position, email, status")
            .order("full_name", { ascending: true }),
        ]);
        if (scheduleResult.error) return respond({ error: scheduleResult.error.message }, 500);
        if (facultyResult.error) return respond({ error: facultyResult.error.message }, 500);
        if (!scheduleResult.data) {
          return respond({ error: "This schedule was not added by an administrator and cannot be edited here." }, 404);
        }
        return respond({
          schedule: scheduleResult.data,
          faculty: facultyResult.data || [],
        });
      }
      if (body.action === "save_schedule") {
        const scheduleId = cleanText(body.schedule_id);
        const facultyId = cleanText(body.faculty_id);
        const subject = cleanText(body.subject);
        const section = cleanText(body.section);
        const room = cleanText(body.room);
        const rawDayOfWeek = cleanText(body.day_of_week);
        const dayOfWeek = Number(rawDayOfWeek);
        const startTime = cleanText(body.start_time).slice(0, 5);
        const endTime = cleanText(body.end_time).slice(0, 5);
        if (!facultyId || !subject || !section || !room) {
          return respond({ error: "Select a faculty member and complete the subject, section, and classroom." }, 400);
        }
        if (subject.length > 120 || section.length > 80 || room.length > 80) {
          return respond({ error: "Keep the subject, section, and classroom names within the field limits." }, 400);
        }
        if (rawDayOfWeek === "" || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
          return respond({ error: "Select a valid teaching day." }, 400);
        }
        if (!SCHEDULE_TIME.test(startTime) || !SCHEDULE_TIME.test(endTime)) {
          return respond({ error: "Select valid start and end times." }, 400);
        }
        if (endTime <= startTime) {
          return respond({ error: "End time must be after start time." }, 400);
        }
        const { data: facultyRow, error: facultyError } = await admin
          .from("faculty")
          .select("id")
          .eq("id", facultyId)
          .maybeSingle();
        if (facultyError) return respond({ error: facultyError.message }, 500);
        if (!facultyRow) return respond({ error: "Faculty member not found." }, 404);
        const payload = {
          faculty_id: facultyId,
          subject,
          section,
          room,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
        };
        if (scheduleId) {
          const { data: existing, error: existingError } = await admin
            .from("class_schedules")
            .select("id")
            .eq("id", scheduleId)
            .eq("created_by_admin", true)
            .maybeSingle();
          if (existingError) return respond({ error: existingError.message }, 500);
          if (!existing) {
            return respond({ error: "This schedule was not added by an administrator and cannot be edited here." }, 404);
          }
          const { data, error } = await admin
            .from("class_schedules")
            .update({ ...payload, updated_at: new Date().toISOString() })
            .eq("id", scheduleId)
            .select(SCHEDULE_COLUMNS)
            .single();
          if (error) return respond({ error: error.message }, 400);
          return respond({ saved: true, schedule: data });
        }
        const { data, error } = await admin
          .from("class_schedules")
          .insert({
            ...payload,
            created_by_admin: true,
            created_by: user.id,
          })
          .select(SCHEDULE_COLUMNS)
          .single();
        if (error) return respond({ error: error.message }, 400);
        return respond({ saved: true, schedule: data });
      }
      if (body.action === "delete_schedule") {
        const scheduleId = cleanText(body.schedule_id);
        if (!scheduleId) return respond({ error: "A schedule ID is required." }, 400);
        const { data: existing, error: existingError } = await admin
          .from("class_schedules")
          .select("id, created_by_admin")
          .eq("id", scheduleId)
          .maybeSingle();
        if (existingError) return respond({ error: existingError.message }, 500);
        if (!existing) return respond({ error: "Schedule not found." }, 404);
        if (!existing.created_by_admin) {
          return respond({ error: "This schedule was not added by an administrator and cannot be removed here." }, 409);
        }
        const { error: deleteError } = await admin
          .from("class_schedules")
          .delete()
          .eq("id", scheduleId);
        if (deleteError) return respond({ error: deleteError.message }, 400);
        return respond({ deleted: true, schedule_id: scheduleId });
      }
      if (body.action !== "invite") return respond({ error: "Unsupported action." }, 400);
      const email = String(body.email || "").trim().toLowerCase();
      const fullName = String(body.full_name || "").trim();
      const accountType = String(body.account_type || "");
      const accountId = String(body.account_id || "").trim();
      const program = String(body.program || "").trim();
      if (!email || !fullName || !["student", "teacher"].includes(accountType)) return respond({ error: "Enter a name, email, and valid account type." }, 400);
      const { data: claim, error: claimError } = await admin
        .from("signup_email_claims")
        .select("email_normalized")
        .eq("email_normalized", email)
        .maybeSingle();
      if (claimError) return respond({ error: claimError.message }, 500);
      if (claim) {
        // GoTrue resends invitations to accounts that have not verified their
        // email yet. Find that account so an admin can send a fresh link
        // instead of being blocked by the duplicate-email guard.
        let existingUser = null;
        for (let page = 1; ; page++) {
          const { data, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (listError) return respond({ error: listError.message }, 500);
          existingUser = data.users.find((account) => account.email?.toLowerCase() === email) || null;
          if (existingUser || data.users.length < 1000) break;
        }
        if (!existingUser || existingUser.email_confirmed_at) {
          return respond({ error: "An account with this email already exists." }, 409);
        }
        const { error: resendError } = await admin.auth.admin.inviteUserByEmail(email, {
          redirectTo: inviteRedirect(accountType),
        });
        if (resendError) return respond({ error: resendError.message }, 400);
        return respond({ invited: true, resent: true });
      }
      const metadata: Record<string, string> = { full_name: fullName, account_type: accountType };
      if (accountId) metadata[accountType === "teacher" ? "faculty_id" : "student_id"] = accountId;
      if (program) metadata.program = program;
      const { error } = await admin.auth.admin.inviteUserByEmail(email, {
        data: metadata,
        redirectTo: inviteRedirect(accountType),
      });
      if (error) return respond({ error: error.message }, 400);
      return respond({ invited: true });
    }

    const allUsers = [];
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return respond({ error: error.message }, 500);
      allUsers.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const users = allUsers.flatMap((account) => {
      const mapped = mapUser(account);
      return mapped ? [mapped] : [];
    }).sort((a, b) => a.full_name.localeCompare(b.full_name));
    return respond({
      users,
      site_url: siteUrl,
      counts: {
        students: users.filter((account) => account.account_type === "student").length,
        teachers: users.filter((account) => account.account_type === "teacher").length,
      },
    });
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Unexpected admin function error." }, 500);
  }
});
