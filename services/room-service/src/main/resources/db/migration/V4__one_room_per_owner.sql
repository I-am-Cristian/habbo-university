-- Seeded minigame rooms have distinct system owners. User-created rooms are unique per owner.
DELETE FROM rooms older
USING rooms newer
WHERE older.owner_id = newer.owner_id
  AND older.owner_id <> '00000000-0000-0000-0000-000000000000'::uuid
  AND (older.created_at < newer.created_at OR (older.created_at = newer.created_at AND older.id::text < newer.id::text));

CREATE UNIQUE INDEX IF NOT EXISTS ux_rooms_owner_id ON rooms(owner_id)
WHERE owner_id <> '00000000-0000-0000-0000-000000000000'::uuid;
