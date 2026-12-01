CREATE TABLE IF NOT EXISTS guest_rooms (
  id TEXT PRIMARY KEY,
  secret_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS guest_room_messages (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  room_id TEXT NOT NULL REFERENCES guest_rooms(id) ON DELETE CASCADE,
  client_message_id TEXT NOT NULL,
  sender_device_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(room_id, client_message_id),
  CHECK (length(trim(sender_name)) BETWEEN 1 AND 32),
  CHECK (length(trim(body)) BETWEEN 1 AND 2000)
);

CREATE INDEX IF NOT EXISTS guest_room_messages_room_seq_idx ON guest_room_messages(room_id, seq);
