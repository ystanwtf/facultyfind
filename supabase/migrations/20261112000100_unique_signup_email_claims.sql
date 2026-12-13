-- Keep one case-insensitive email claim for every Supabase Auth user.
-- The primary key makes concurrent account creation attempts serialize safely.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM auth.users
    WHERE email IS NOT NULL
    GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot create email claims: auth.users contains duplicate emails after normalization.';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.signup_email_claims (
  email_normalized text PRIMARY KEY
    CHECK (email_normalized = lower(btrim(email_normalized))),
  auth_user_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.signup_email_claims (email_normalized, auth_user_id)
SELECT lower(btrim(email)), id
FROM auth.users
WHERE email IS NOT NULL
ON CONFLICT (email_normalized) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sync_signup_email_claim()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  normalized_email text;
  previous_normalized_email text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.signup_email_claims
    WHERE auth_user_id = OLD.id;
    RETURN OLD;
  END IF;

  normalized_email := lower(btrim(NEW.email));

  IF TG_OP = 'UPDATE' THEN
    previous_normalized_email := lower(btrim(OLD.email));
    IF normalized_email IS NOT DISTINCT FROM previous_normalized_email THEN
      RETURN NEW;
    END IF;

    -- Release this user's old claim before taking the new one. If another
    -- account owns the new email, the insert fails and the transaction rolls
    -- back, restoring the old claim.
    DELETE FROM public.signup_email_claims
    WHERE auth_user_id = NEW.id;
  END IF;

  IF normalized_email IS NOT NULL AND normalized_email <> '' THEN
    INSERT INTO public.signup_email_claims (email_normalized, auth_user_id)
    VALUES (normalized_email, NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_signup_email_claim_after_insert ON auth.users;
CREATE TRIGGER sync_signup_email_claim_after_insert
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_signup_email_claim();

DROP TRIGGER IF EXISTS sync_signup_email_claim_after_email_update ON auth.users;
CREATE TRIGGER sync_signup_email_claim_after_email_update
AFTER UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_signup_email_claim();

DROP TRIGGER IF EXISTS sync_signup_email_claim_after_delete ON auth.users;
CREATE TRIGGER sync_signup_email_claim_after_delete
AFTER DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_signup_email_claim();

ALTER TABLE public.signup_email_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.signup_email_claims FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.signup_email_claims TO service_role;
