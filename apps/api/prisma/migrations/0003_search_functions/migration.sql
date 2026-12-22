-- Is a listing open at this moment? NULL means we hold no hours for it.
-- Hours are minutes after midnight in India. closes_minute above 1440 runs past
-- midnight, so the previous day's row is checked as well. day_of_week: 0 = Sunday.
-- A row for a special date replaces the weekly rows of the same branch on that date.
CREATE FUNCTION entity_is_open(p_entity uuid, p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE AS $$
  WITH moment AS (
    SELECT (p_at AT TIME ZONE 'Asia/Kolkata')::date AS today,
           (extract(hour FROM p_at AT TIME ZONE 'Asia/Kolkata') * 60
            + extract(minute FROM p_at AT TIME ZONE 'Asia/Kolkata'))::int AS minute
  ),
  days AS (
    SELECT today AS d, minute AS m FROM moment
    UNION ALL
    SELECT today - 1, minute + 1440 FROM moment
  )
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM availability WHERE entity_id = p_entity) THEN NULL
    ELSE EXISTS (
      SELECT 1
      FROM availability a CROSS JOIN days
      WHERE a.entity_id = p_entity
        AND NOT a.is_closed
        AND days.m >= a.opens_minute AND days.m < a.closes_minute
        AND (
          a.special_date = days.d
          OR (a.day_of_week = extract(dow FROM days.d)::int
              AND NOT EXISTS (
                SELECT 1 FROM availability s
                WHERE s.entity_id = p_entity
                  AND s.special_date = days.d
                  AND s.branch_id IS NOT DISTINCT FROM a.branch_id))
        )
    )
  END
$$;
