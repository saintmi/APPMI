-- APPMI accesses Neon through server-side DATABASE_URL and authenticated /api routes.
-- The Neon Data API and Neon Auth are not used by this application. Keep the
-- public Data API roles unable to inspect or mutate APPMI's public schema.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC, anonymous, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anonymous, authenticated;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anonymous, authenticated;
REVOKE ALL PRIVILEGES ON SCHEMA public FROM PUBLIC, anonymous, authenticated;

-- Prevent future migrations/objects from reintroducing broad Data API grants.
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anonymous, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anonymous, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anonymous, authenticated;
