# FacultyFind starter

A multi-page mobile-friendly HTML/CSS/JavaScript prototype. Open this folder in VS Code and start Live Server from index.html.

Screens: index.html (welcome), signin.html, signup.html, verify.html, student-dashboard.html, teacher-dashboard.html, faculty-search.html, faculty-details.html, profile.html.

Set your Project URL and Publishable key in js/supabase.js. Never put a Supabase Secret/service-role key in browser code. For local email confirmations, set Supabase Site URL to your Live Server origin and allow that origin in Redirect URLs (example http://127.0.0.1:5500/**). Supabase's built-in email sender has restrictions; see https://supabase.com/docs/guides/auth/auth-smtp.

Role routing from user metadata is prototype-only, not secure authorization. Before real student/teacher data, add profile tables, teacher verification, and Row Level Security policies.

