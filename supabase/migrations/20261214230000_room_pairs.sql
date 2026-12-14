-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Room pairs (Q-018, D-026). No hotel room data: people are paired (women with women, men with men),
-- the pairs are printed, and room numbers are written in by hand at the hotel. One person may be alone.
-- Only verified attendees. Organisers only; all changes go through the functions below.
CREATE TABLE public.room_members (
  registration_id uuid PRIMARY KEY REFERENCES public.registrations (id) ON DELETE CASCADE,
  room_no int NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL
);
CREATE INDEX room_members_room_no ON public.room_members (room_no);
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY room_members_organiser_read ON public.room_members FOR SELECT TO authenticated
  USING ((SELECT private.is_organiser()));
REVOKE ALL ON public.room_members FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.room_members FROM authenticated;

-- Someone who is no longer verified leaves their room automatically.
CREATE FUNCTION private.leave_room_when_unverified() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.room_members WHERE registration_id = NEW.id;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION private.leave_room_when_unverified() FROM public, anon, authenticated;
CREATE TRIGGER registrations_leave_room AFTER UPDATE OF verified ON public.registrations
  FOR EACH ROW WHEN (OLD.verified AND NOT NEW.verified)
  EXECUTE FUNCTION private.leave_room_when_unverified();

-- Checks one room's members: 1–2 people, all verified, one gender. Raises otherwise.
CREATE FUNCTION private.check_room(members uuid[]) RETURNS void
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE n int; nv int; ng int;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE r.verified), count(DISTINCT lower(btrim(r.gender)))
    INTO n, nv, ng
    FROM public.registrations r WHERE r.id = ANY (members);
  IF n <> cardinality(members) OR n NOT BETWEEN 1 AND 2 THEN
    RAISE EXCEPTION 'a room holds 1 or 2 registered people' USING ERRCODE = '22023';
  END IF;
  IF nv <> n THEN
    RAISE EXCEPTION 'only verified people can be given a room' USING ERRCODE = '22023';
  END IF;
  IF ng <> 1 THEN
    RAISE EXCEPTION 'women share with women, men with men' USING ERRCODE = '22023';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION private.check_room(uuid[]) FROM public, anon, authenticated;

-- Replace all pairs at once (the "Make pairs" button). rooms = JSON array of arrays of registration ids.
CREATE FUNCTION public.save_room_pairs(rooms jsonb) RETURNS int
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE room jsonb; members uuid[]; i int := 0;
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(rooms) <> 'array' THEN
    RAISE EXCEPTION 'rooms must be a list' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.room_members WHERE true;
  FOR room IN SELECT * FROM jsonb_array_elements(rooms) LOOP
    i := i + 1;
    members := ARRAY(SELECT jsonb_array_elements_text(room)::uuid);
    PERFORM private.check_room(members);
    INSERT INTO public.room_members (registration_id, room_no, updated_by)
      SELECT m, i, auth.uid() FROM unnest(members) m;  -- primary key: nobody twice
  END LOOP;
  RETURN i;
END $$;

-- Swap two people between their rooms (same gender; both must already have a room).
CREATE FUNCTION public.swap_room_members(a uuid, b uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE ra int; rb int;
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT room_no INTO ra FROM public.room_members WHERE registration_id = a FOR UPDATE;
  SELECT room_no INTO rb FROM public.room_members WHERE registration_id = b FOR UPDATE;
  IF ra IS NULL OR rb IS NULL THEN
    RAISE EXCEPTION 'both people need a room first' USING ERRCODE = 'P0002';
  END IF;
  PERFORM private.check_room(ARRAY[a, b]);  -- same gender, both verified
  UPDATE public.room_members SET room_no = CASE registration_id WHEN a THEN rb ELSE ra END,
         updated_at = now(), updated_by = auth.uid()
   WHERE registration_id IN (a, b);
END $$;

-- Move one person into a room that has space (to_room), or into a new room alone (to_room NULL).
-- Also places someone who has no room yet (e.g. verified after the pairs were made).
CREATE FUNCTION public.move_to_room(person uuid, to_room int) RETURNS int
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE target int := to_room; others uuid[];
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('public.room_members'));
  IF target IS NULL THEN
    SELECT coalesce(max(m.room_no), 0) + 1 INTO target FROM public.room_members m;
  END IF;
  others := ARRAY(SELECT m.registration_id FROM public.room_members m
                   WHERE m.room_no = target AND m.registration_id <> person);
  IF to_room IS NOT NULL AND cardinality(others) = 0 THEN
    RAISE EXCEPTION 'that room does not exist' USING ERRCODE = 'P0002';
  END IF;
  PERFORM private.check_room(others || person);
  INSERT INTO public.room_members (registration_id, room_no, updated_by)
    VALUES (person, target, auth.uid())
    ON CONFLICT (registration_id) DO UPDATE
      SET room_no = excluded.room_no, updated_at = now(), updated_by = excluded.updated_by;
  RETURN target;
END $$;

REVOKE EXECUTE ON FUNCTION public.save_room_pairs(jsonb), public.swap_room_members(uuid, uuid),
  public.move_to_room(uuid, int) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_room_pairs(jsonb), public.swap_room_members(uuid, uuid),
  public.move_to_room(uuid, int) TO authenticated;
