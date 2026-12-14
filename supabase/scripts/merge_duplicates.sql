-- One-off data change (Q-014): merge duplicate registrations. Run only with the user's approval, after
-- migration 20261214200000 (backup table). Contains no personal data; it finds the pairs itself.
--
-- A duplicate = same full name (case and spaces ignored). For each pair:
--   keep   = the LATER registration (latest photo and latest answers; user, 2026-12-14)
--   fill   = any field the later one left empty is copied from the earlier one
--   remove = the earlier registration is copied to private.removed_registrations, then deleted
-- Safety: stops without changing anything unless there are exactly :expected_pairs pairs of 2 and none of
-- the rows is checked in. Wrap in BEGIN/COMMIT so it is all or nothing.
DO $$
DECLARE
  -- 6 on live (2026-12-14). Tests override with: SET merge.expected_pairs = '<n>';
  expected_pairs constant int := coalesce(nullif(current_setting('merge.expected_pairs', true), '')::int, 6);
  g record; col text; n_pairs int; n_bad int;
BEGIN
  CREATE TEMP TABLE dup_pairs ON COMMIT DROP AS
  WITH k AS (
    SELECT id, created_at, coalesce(checked_in, false) AS checked_in,
           lower(regexp_replace(btrim(full_name), '\s+', ' ', 'g')) AS nk
      FROM public.registrations)
  SELECT nk,
         (array_agg(id ORDER BY created_at DESC))[1] AS keep_id,
         (array_agg(id ORDER BY created_at DESC))[2] AS drop_id,
         count(*) AS n, bool_or(checked_in) AS any_checked_in
    FROM k WHERE nk <> '' GROUP BY nk HAVING count(*) > 1;

  SELECT count(*), count(*) FILTER (WHERE n <> 2 OR any_checked_in) INTO n_pairs, n_bad FROM dup_pairs;
  IF n_pairs <> expected_pairs OR n_bad > 0 THEN
    RAISE EXCEPTION 'stopped: found % duplicate groups (expected %), % not a plain unchecked pair',
      n_pairs, expected_pairs, n_bad;
  END IF;

  FOR g IN SELECT * FROM dup_pairs LOOP
    FOR col IN
      SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'registrations'
         AND column_name NOT IN ('id', 'created_at', 'registration_number', 'reg_number', 'pass_token',
                                 'checked_in', 'checked_in_at', 'checked_in_by')
    LOOP
      EXECUTE format(
        'UPDATE public.registrations k SET %1$I = d.%1$I FROM public.registrations d
          WHERE k.id = $1 AND d.id = $2
            AND (k.%1$I IS NULL OR btrim(k.%1$I::text) = '''')
            AND d.%1$I IS NOT NULL AND btrim(d.%1$I::text) <> ''''', col)
      USING g.keep_id, g.drop_id;
    END LOOP;
    INSERT INTO private.removed_registrations (id, registration_number, merged_into, reason, data)
      SELECT d.id, d.registration_number, g.keep_id, 'duplicate: merged into the later registration', to_jsonb(d)
        FROM public.registrations d WHERE d.id = g.drop_id;
    DELETE FROM public.registrations WHERE id = g.drop_id;
  END LOOP;
  RAISE NOTICE 'merged % pairs', n_pairs;
END $$;
