# FacultyFind – Teacher screens

Plain HTML + CSS + JavaScript (ES modules). Each screen has its own HTML, CSS and JS file.

| Screen | HTML | CSS | JS |
| --- | --- | --- | --- |
| Dashboard | teacher-dashboard.html | css/teacher/teacher-dashboard.css | js/teacher/teacher-dashboard.js |
| Current availability | availability-details.html | css/teacher/availability-details.css | js/teacher/availability-details.js |
| Update availability | update-availability.html | css/teacher/update-availability.css | js/teacher/update-availability.js |
| Availability updated | availability-updated.html | css/teacher/availability-updated.css | js/teacher/availability-updated.js |
| Today's classes | todays-classes.html | css/teacher/todays-classes.css | js/teacher/todays-classes.js |
| Teaching week | teaching-week.html | css/teacher/teaching-week.css | js/teacher/teaching-week.js |
| My requests | poke-requests.html | css/teacher/poke-requests.css | js/teacher/poke-requests.js |
| Request details | request-details.html | css/teacher/request-details.css | js/teacher/request-details.js |
| Decline request | decline-request.html | css/teacher/decline-request.css | js/teacher/decline-request.js |
| Calendar | teacher-calendar.html | css/teacher/teacher-calendar.css | js/teacher/teacher-calendar.js |
| Add calendar event | add-calendar-event.html | css/teacher/add-calendar-event.css | js/teacher/add-calendar-event.js |
| Profile | teacher-profile.html | css/teacher/teacher-profile.css | js/teacher/teacher-profile.js |
| Teacher class schedule | teacher-class-schedule.html | css/teacher/teacher-class-schedule.css | js/teacher/teacher-class-schedule.js |
| Add class schedule | add-class-schedule.html | css/teacher/add-class-schedule.css | js/teacher/add-class-schedule.js |
| Edit class schedule | edit-class-schedule.html | css/teacher/edit-class-schedule.css | js/teacher/edit-class-schedule.js |

Shared files:
- `css/teacher/base.css` – colors, phone frame, cards, buttons, badges, bottom menu
- `js/supabase-client.js` – your Supabase URL/key, table names, login page
- `js/teacher/data.js` – all Supabase reads/writes (falls back to demo data)
- `js/teacher/rules.js` – availability expiry, "In Class" priority, 8:00 PM auto-decline
- `js/teacher/ui.js` – logo, bottom menu, icons, formatting helpers
- `supabase/teacher-schema.sql` – tables + security rules to run in the SQL editor

## Setup
1. Copy everything into your project folder (keeps your existing `css/styles.css` and `js/supabase.js` untouched).
2. Open `js/supabase-client.js`, paste your Supabase URL and anon key, and set `LOGIN_PAGE`.
3. Run `supabase/teacher-schema.sql` in the Supabase SQL editor.
4. Add a row in `faculty` for each teacher (id = their auth user id).
5. Open with Live Server (ES modules need http://, not file://).

Until step 2 is done, the screens run in demo mode with sample data.

## Admin class schedule screens
The three new screens are admin-focused. Faculty selection, adding, and editing work in demo mode on this device. Existing classes are shared with the teacher schedule screens. The sample faculty selector includes Jake Abogado and Maria Santos; Maria starts with no assignments.

Live admin access is intentionally not enabled: the supplied schema has no admin role and only allows teachers to read their own faculty profile. No database permissions were widened. Connect your existing admin authorization and all-faculty reads/writes before using these new screens with live data. The original teacher screens remain unchanged.

The add/edit screens share `js/teacher/class-schedule-form.js` and `js/teacher/schedule-helpers.js`. Edit CSS loads the add CSS for consistent fields.
