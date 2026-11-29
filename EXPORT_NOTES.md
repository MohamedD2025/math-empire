# DealFalcon - clean export (2026-10-05)

Current product: Tests (Easy/Medium/Hard, 50 questions each in src/lib/test-bank.ts), History (test results), MODY, Community (posts, replies, polls, file attachments), Feedback, email/Google/Microsoft auth.

The old Consultation / Continue Negotiation system has been removed from the source code.

Database: apply drizzle/migrations in order on a fresh backend. Migrations 0000-0010 are historical and create the old
`consultations` / `consultation_continuations` tables; later migrations depend on them (mody_conversations.consultation_id FK),
so the history is kept intact. Migration 0022 marks them DEPRECATED. They are unused by the app and contain no data.

No user data, uploaded files, or secrets are included. Copy .env.example to .env and fill in your backend values.
