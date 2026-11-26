ALTER TABLE refresh_tokens
    DROP COLUMN IF EXISTS replaced_by_hash,
    DROP COLUMN IF EXISTS revoked_at,
    DROP COLUMN IF EXISTS absolute_expires_at,
    DROP COLUMN IF EXISTS family_id;
