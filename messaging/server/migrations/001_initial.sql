CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  username varchar(24) NOT NULL UNIQUE,
  display_name varchar(48) NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_username_format CHECK (username ~ '^[a-z0-9_]{3,24}$')
);

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY,
  pair_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_seq bigint NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  seq bigserial UNIQUE NOT NULL,
  id uuid PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_message_id uuid NOT NULL,
  body varchar(2000) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  read_at timestamptz,
  CONSTRAINT messages_sender_client_unique UNIQUE (sender_id, client_message_id),
  CONSTRAINT messages_body_not_empty CHECK (length(btrim(body)) > 0)
);

CREATE TABLE IF NOT EXISTS message_events (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type varchar(32) NOT NULL,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS conversation_members_user_idx ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS messages_conversation_seq_idx ON messages(conversation_id, seq);
CREATE INDEX IF NOT EXISTS message_events_user_id_idx ON message_events(user_id, id);
CREATE INDEX IF NOT EXISTS users_username_search_idx ON users(username);
