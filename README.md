# FacultyFind

A multi-page, mobile-friendly HTML/CSS/JavaScript app. Open the folder in VS Code and start Live Server from `index.html`.

## Screens

| Area | Screens |
| --- | --- |
| Welcome and account | `index.html`, `signin.html`, `signup.html`, `verify.html`, `forgot-password.html`, `reset-password.html` |
| Student | `student-dashboard.html`, `faculty-search.html`, `faculty-details.html`, `my-pokes.html`, `notifications.html`, `profile.html`, `settings.html`, `student-calendar.html`, `appointment-request.html`, `appointment-details.html` |
| Faculty | `teacher-dashboard.html`, `update-availability.html`, `availability-details.html`, `availability-updated.html`, `todays-classes.html`, `teaching-week.html`, `poke-requests.html`, `request-details.html`, `decline-request.html`, `teacher-calendar.html`, `add-calendar-event.html`, `teacher-profile.html` |
| Administration | `admin-login.html`, `admin-dashboard.html`, `admin-users.html`, `admin-user-details.html`, `admin-add-user.html`, `admin-faculty.html`, `admin-faculty-details.html`, `admin-edit-faculty.html`, `admin-appointments.html`, `admin-schedules.html`, `admin-add-schedule.html`, `admin-edit-schedule.html`, `admin-settings.html`, `admin-security.html` |

## Stylesheet layout

- `css/base.css` contains the shared reset and design tokens.
- `css/pages/<screen>.css` is the complete stylesheet for that HTML screen. Shared components are copied into the page file in the original cascade order so each screen stays self-contained.
- `css/pages/admin-nav.css` is loaded after every admin page stylesheet. It owns the shared bottom navigation geometry, the yellow circular selected item, the short-phone dock spacing, and the notification bell panel, so the dock and header controls cannot drift between admin screens.
- `css/teacher/base.css` and `css/teacher/<screen>.css` serve the faculty screens.

Every top-level screen container (`.phone`, `.admin-app-screen`, `.scenic-screen`, and the welcome screen) uses the same 25px corner radius.

There is no longer a shared monolithic `css/styles.css` file.

## Supabase setup

1. Both `js/supabase.js` (student and admin pages) and `js/supabase-client.js` (faculty module pages) are configured with this project's URL and publishable key. Never put a secret/service-role key in browser code. Teacher screens now run in live mode and require a teacher sign-in; the localStorage demo fallback is only used if those keys are removed.
2. Run the migrations in `supabase/migrations/` in order, or run the equivalent `supabase/teacher-schema.sql`. Both are safe to re-run. The appointment migration adds `request_type`, `appointment_date`, and `appointment_time` to `poke_requests`; the admin schedule migration adds `created_by_admin`, `created_by`, and `updated_at` to `class_schedules`.
3. The SQL creates the faculty tables, the `faculty_directory` view, RLS policies, indexes, the realtime publication entry for `poke_requests`, and a trigger that keeps a `faculty` row in sync with every teacher auth account. Existing teacher accounts are backfilled.
4. For local email confirmation, set the Supabase Site URL to the origin you will open on the device (for example `http://10.189.95.24:5500`) and add `http://<that-origin>/**` to Redirect URLs. Do not use `127.0.0.1` for links that will be opened on a phone; loopback points at the phone itself, not the computer running the app.

### Poke delivery

- The student dashboard reads active teachers from `faculty_directory` and inserts a real `poke_requests` row for the selected teacher.
- The teacher dashboard and request list subscribe to Supabase Realtime and also poll every 30 seconds plus refresh when the tab becomes visible. If Realtime is unavailable, pokes still appear without a manual reload.
- A teacher can confirm or decline a request; the student history is available at `my-pokes.html`.
- Unanswered poke requests are treated as declined at 8:00 PM Philippine time. Schedule `public.auto_decline_expired_pokes()` with pg_cron if you want the database row itself updated automatically.

### Appointment requests

- Students search the live `faculty_directory` from `faculty-search.html`, open a faculty profile, and submit `appointment-request.html`.
- Signed-in appointment requests are inserted into the same `poke_requests` inbox with `request_type = 'appointment'`, so they appear on the teacher dashboard, request list, and request details.
- Appointment requests do not auto-decline at 8:00 PM. They stay pending until the teacher confirms or declines them.
- The student calendar, notifications, and `appointment-details.html` read the student's Supabase appointment rows; localStorage remains the signed-out/demo fallback. Teacher responses are handled by the separate `request-details.html` screen.
- The admin dashboard counts appointments from `poke_requests`, and teacher calendar events can be edited or deleted from `teacher-calendar.html`.

## Admin function

The admin dashboard reads student and teacher Auth accounts through `supabase/functions/admin-users`. Deploy it from this repository with the Supabase CLI:

```sh
supabase login
supabase link --project-ref jvzizvvjukqwnbijlvea
supabase functions deploy admin-users
```

The admin function also powers the user and faculty workflows:

- `admin-users.html` lists accounts and links each card to `admin-user-details.html?id=<user-id>`.
- `admin-user-details.html` shows the profile, personal information, and account status. **Edit User** opens `admin-add-user.html?edit=<user-id>`; **Change Password** opens the shared password dialog and calls the `set_password` action; **Deactivate Account** / **Activate Account** calls the `set_active` action.
- `admin-faculty.html` lists teacher accounts and links each card to `admin-faculty-details.html?id=<user-id>`.
- `admin-faculty-details.html` shows the faculty profile and availability-aware status. **Edit Faculty** opens `admin-edit-faculty.html?id=<user-id>`; **Change Password** opens the shared password dialog and calls the `set_password` action.
- `admin-add-user.html?edit=<user-id>` prefills the student/user form, locks email and role, and saves through the `update_user` action.
- `admin-edit-faculty.html?id=<user-id>` prefills the faculty profile form, supports an optional profile photo, and saves through the `update_user` action. The account access switch calls `set_active`; **Save changes** returns to the matching faculty details screen and **Cancel** returns without saving.
- `admin-schedules.html` is the calendar dock destination. It lists only schedules created through the admin screens, with search, day filters, and links to `admin-edit-schedule.html?id=<schedule-id>`. Typing a faculty name also shows matching faculty directly; selecting one opens `admin-add-schedule.html?faculty=<id>` with that teacher preselected. `admin-add-schedule.html` creates a schedule and `admin-edit-schedule.html` updates or removes one through `list_schedules`, `get_schedule`, `save_schedule`, and `delete_schedule`.
- Admin-created schedules set `class_schedules.created_by_admin = true`. Rows created by teachers or seeded as demo data keep the default `false`, so they never appear in the admin schedule list or count toward an admin-visible "In Class" status.
- `admin-settings.html` and `admin-security.html` hold the administrator profile, reduce-motion preference, activity log, password change, current-device sign-out, and other-session sign-out. The Settings screens use their own flow layout instead of the logo/bell header.
- Password changes are admin-only. `set_password` requires at least 8 characters, updates the target student or faculty Auth account, and leaves existing sessions alone; share the new password with the account owner so they can use it at their next sign-in.
- `delete_orphan_request` removes a `poke_requests` row only when its `student_id` is empty or no longer belongs to an Auth account. Requests owned by a real account are rejected, so QA/demo rows can be cleaned out of teacher inboxes without touching real student requests.
- Deactivated accounts are banned in Auth, cannot sign in, and appear with a red status in the admin list.
- Every admin app screen shares the same bottom dock: Dashboard, Users (or Faculty in faculty context), Calendar, and Settings. The Calendar icon opens teacher schedule management; appointments remain reachable from the dashboard. The header bell opens the pending appointment requests.

Set the `APP_SITE_URL` function secret to the phone-reachable app origin so invitation links return to password setup. Use the computer's LAN address (or a public tunnel), never `127.0.0.1` or `localhost`, because those addresses resolve to the phone itself:

```sh
supabase secrets set APP_SITE_URL=http://10.189.95.24:5500
```

Then set Supabase Auth **Site URL** to the same origin and add `http://10.189.95.24:5500/**` to **Redirect URLs**. The `admin-users` function prefers a non-loopback `APP_SITE_URL`, so invitations opened on a phone reach the computer running the app. If the LAN address changes after reconnecting to Wi-Fi, update both the secret and the Supabase Auth URLs. The admin allowlist currently uses `christianpaul101720@gmail.com` plus admin app-metadata roles.

## Testing on a phone

Serve the folder on all interfaces rather than localhost only:

```sh
python -m http.server 5500 --bind 0.0.0.0
```

Allow inbound TCP 5500 on the network profile Windows is using (Windows Defender Firewall), then open `http://<computer-LAN-IP>:5500/` on a phone connected to the same Wi-Fi or hotspot. If Windows marks that network as **Public**, allow the port on the Public profile or switch the network to **Private**. The computer's Wi-Fi address can change after reconnecting; check it with `Get-NetIPAddress -AddressFamily IPv4`.

Supabase Auth must know the same address for email links:

- Set the Auth **Site URL** to the current LAN origin, for example `http://10.189.95.24:5500`.
- Add `http://<computer-LAN-IP>:5500/**`, `http://127.0.0.1:5500/**`, and `http://localhost:5500/**` to the redirect allowlist.
- Set the `admin-users` secret `APP_SITE_URL` to the same LAN origin. Invitation links use that non-loopback origin, so the email can be opened on the phone while the static server is running.
- The phone and computer must be on the same network. The password-setup page will not load on the phone if the server is stopped or the LAN address in `APP_SITE_URL` is out of date.

Signed-in poke and appointment requests are stored in Supabase and are shared between the student and teacher accounts. LocalStorage is only the signed-out/demo fallback for appointments and sample teacher data.
