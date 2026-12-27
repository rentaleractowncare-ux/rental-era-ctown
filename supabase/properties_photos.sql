-- ============================================================
-- Rental Era Ctown — add `photos` jsonb column to `properties`
-- ------------------------------------------------------------
-- Run this in the Supabase SQL Editor ONCE.
-- It backfills `photos` from the legacy single `image` column
-- (so no existing data is lost) and adds the new array column.
-- ============================================================

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS photos jsonb DEFAULT '[]'::jsonb;

-- Backfill: if photos is empty but an image exists, promote it to photos[0].
UPDATE public.properties
   SET photos = jsonb_build_array(image)
 WHERE (photos IS NULL OR jsonb_array_length(photos) = 0)
   AND image IS NOT NULL
   AND image <> '';
