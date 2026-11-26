ALTER TABLE refresh_tokens
    ADD COLUMN IF NOT EXISTS family_id UUID,
    ADD COLUMN IF NOT EXISTS absolute_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS replaced_by_hash TEXT;

UPDATE refresh_tokens
SET
    family_id = COALESCE(family_id, gen_random_uuid()),
    absolute_expires_at = COALESCE(absolute_expires_at, expires_at)
WHERE family_id IS NULL OR absolute_expires_at IS NULL;

ALTER TABLE refresh_tokens
    ALTER COLUMN family_id SET NOT NULL,
    ALTER COLUMN absolute_expires_at SET NOT NULL;
