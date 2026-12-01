import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool, type PoolClient } from "pg";
import type { ConversationRecord, MessageRecord, MessagingRepository, PublicUser, SyncEvent, SyncResult, UserRecord } from "./types.js";

type DbUser = { id: string; username: string; display_name: string; password_hash: string };
type DbMessage = {
  id: string; client_message_id: string; seq: string | number; conversation_id: string;
  sender_id: string; body: string; created_at: Date | string; received_at: Date | string | null; read_at: Date | string | null;
};
const toIso = (value: Date | string) => new Date(value).toISOString();
const publicUser = (row: DbUser): PublicUser => ({ id: row.id, username: row.username, displayName: row.display_name });
const mapMessage = (row: DbMessage): MessageRecord => ({
  id: row.id,
  clientMessageId: row.client_message_id,
  serverSeq: Number(row.seq),
  conversationId: row.conversation_id,
  senderId: row.sender_id,
  text: row.body,
  createdAt: toIso(row.created_at),
  status: row.read_at ? "read" : row.received_at ? "received" : "sent",
});

export class PostgresMessagingRepository implements MessagingRepository {
  readonly pool: Pool;

  constructor(databaseUrl: string, pool?: Pool) {
    this.pool = pool || new Pool({ connectionString: databaseUrl, max: 10, idleTimeoutMillis: 30000 });
  }

  async migrate() {
    const migrationUrl = new URL("../migrations/001_initial.sql", import.meta.url);
    await this.pool.query(await readFile(migrationUrl, "utf8"));
  }

  async registerUser(user: UserRecord) {
    try {
      await this.pool.query(
        "INSERT INTO users(id, username, display_name, password_hash) VALUES($1, $2, $3, $4)",
        [user.id, user.username, user.displayName, user.passwordHash],
      );
      return true;
    } catch (error) {
      if ((error as { code?: string }).code === "23505") return false;
      throw error;
    }
  }

  async userByUsername(username: string) {
    const result = await this.pool.query<DbUser>(
      "SELECT id, username, display_name, password_hash FROM users WHERE username = $1 LIMIT 1",
      [username],
    );
    const row = result.rows[0];
    return row ? { id: row.id, username: row.username, displayName: row.display_name, passwordHash: row.password_hash } : null;
  }

  async userById(userId: string) {
    const result = await this.pool.query<DbUser>(
      "SELECT id, username, display_name, password_hash FROM users WHERE id = $1 LIMIT 1",
      [userId],
    );
    const row = result.rows[0];
    return row ? { id: row.id, username: row.username, displayName: row.display_name, passwordHash: row.password_hash } : null;
  }

  async deleteUser(userId: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId]);
      if (!existing.rowCount) {
        await client.query("COMMIT");
        return false;
      }
      await client.query(
        "DELETE FROM conversations WHERE id IN (SELECT conversation_id FROM conversation_members WHERE user_id = $1)",
        [userId],
      );
      const deleted = await client.query("DELETE FROM users WHERE id = $1", [userId]);
      await client.query("COMMIT");
      return (deleted.rowCount || 0) > 0;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async searchUsers(query: string, excludingUserId: string) {
    const prefix = query.replace(/[\\%_]/g, "\\$&") + "%";
    const result = await this.pool.query<DbUser>(
      "SELECT id, username, display_name, password_hash FROM users WHERE username LIKE $1 ESCAPE E'\\\\' AND id <> $2 ORDER BY username LIMIT 12",
      [prefix, excludingUserId],
    );
    return result.rows.map(publicUser);
  }

  async createConversation(userId: string, otherUserId: string): Promise<ConversationRecord> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const pairKey = [userId, otherUserId].sort().join(":");
      await client.query("INSERT INTO conversations(id, pair_key) VALUES($1, $2) ON CONFLICT(pair_key) DO NOTHING", [randomUUID(), pairKey]);
      const conversation = await client.query<{ id: string }>("SELECT id FROM conversations WHERE pair_key = $1", [pairKey]);
      const id = conversation.rows[0]?.id;
      if (!id) throw new Error("No se pudo crear la conversación.");
      await client.query(
        "INSERT INTO conversation_members(conversation_id, user_id) VALUES($1, $2), ($1, $3) ON CONFLICT DO NOTHING",
        [id, userId, otherUserId],
      );
      await client.query("COMMIT");
      const result = await this.conversationForUser(userId, id);
      if (!result) throw new Error("No se pudo cargar la conversación.");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  private async conversationForUser(userId: string, conversationId: string) {
    const result = await this.pool.query<{
      id: string; partner_id: string; partner_username: string; partner_name: string; updated_at: Date | string;
    }>(
      "SELECT c.id, u.id AS partner_id, u.username AS partner_username, u.display_name AS partner_name, " +
      "COALESCE(MAX(m.created_at), c.created_at) AS updated_at " +
      "FROM conversations c JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = $1 " +
      "JOIN conversation_members other ON other.conversation_id = c.id AND other.user_id <> $1 " +
      "JOIN users u ON u.id = other.user_id LEFT JOIN messages m ON m.conversation_id = c.id " +
      "WHERE c.id = $2 GROUP BY c.id, u.id",
      [userId, conversationId],
    );
    const row = result.rows[0];
    return row ? {
      id: row.id, partnerId: row.partner_id, partnerUsername: row.partner_username,
      partnerName: row.partner_name, updatedAt: toIso(row.updated_at),
    } : null;
  }

  async listConversations(userId: string) {
    const ids = await this.pool.query<{ id: string }>(
      "SELECT c.id FROM conversations c JOIN conversation_members cm ON cm.conversation_id = c.id " +
      "WHERE cm.user_id = $1 ORDER BY c.created_at DESC",
      [userId],
    );
    const result: ConversationRecord[] = [];
    for (const row of ids.rows) {
      const item = await this.conversationForUser(userId, row.id);
      if (item) result.push(item);
    }
    return result;
  }

  async addMessage(userId: string, conversationId: string, clientMessageId: string, text: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const membership = await client.query(
        "SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2",
        [conversationId, userId],
      );
      if (!membership.rowCount) throw Object.assign(new Error("No tienes acceso a esta conversación."), { statusCode: 404 });

      let result = await client.query<DbMessage>(
        "INSERT INTO messages(id, conversation_id, sender_id, client_message_id, body) VALUES($1, $2, $3, $4, $5) " +
        "ON CONFLICT(sender_id, client_message_id) DO NOTHING " +
        "RETURNING id, client_message_id, seq, conversation_id, sender_id, body, created_at, received_at, read_at",
        [randomUUID(), conversationId, userId, clientMessageId, text],
      );
      let row = result.rows[0];
      const inserted = !!row;
      if (!row) {
        result = await client.query<DbMessage>(
          "SELECT id, client_message_id, seq, conversation_id, sender_id, body, created_at, received_at, read_at " +
          "FROM messages WHERE sender_id = $1 AND client_message_id = $2",
          [userId, clientMessageId],
        );
        row = result.rows[0];
        if (!row || row.conversation_id !== conversationId || row.body !== text) {
          throw Object.assign(new Error("El identificador del mensaje ya se usó con otro contenido."), { statusCode: 409 });
        }
      }
      if (!row) throw new Error("No se guardó el mensaje.");
      const message = mapMessage(row);
      const notifyUserIds = await this.memberIdsWithClient(client, conversationId, userId);
      if (inserted) {
        const participants = await client.query<{ user_id: string; display_name: string }>(
          "SELECT u.id AS user_id, u.display_name FROM conversation_members cm JOIN users u ON u.id = cm.user_id " +
          "WHERE cm.conversation_id = $1",
          [conversationId],
        );
        const partner = participants.rows.find(participant => participant.user_id !== userId);
        const senderName = participants.rows.find(participant => participant.user_id === userId)?.display_name || "Usuario";
        const baseMessage = {
          id: message.id, clientMessageId: message.clientMessageId, serverSeq: message.serverSeq,
          conversationId: message.conversationId, senderId: message.senderId, text: message.text,
          createdAt: message.createdAt, status: "sent",
        };
        for (const participant of participants.rows) {
          const payload = {
            message: baseMessage,
            conversationTitle: participant.user_id === userId ? partner?.display_name || "Conversación" : senderName,
          };
          await client.query(
            "INSERT INTO message_events(user_id, event_type, conversation_id, message_id, payload) " +
            "VALUES($1, 'message.created', $2, $3, $4::jsonb)",
            [participant.user_id, conversationId, message.id, JSON.stringify(payload)],
          );
        }
      }
      await client.query("COMMIT");
      return { message, notifyUserIds };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  private async memberIdsWithClient(client: PoolClient, conversationId: string, excludingUserId?: string) {
    const result = await client.query<{ user_id: string }>(
      "SELECT user_id FROM conversation_members WHERE conversation_id = $1 AND ($2::uuid IS NULL OR user_id <> $2)",
      [conversationId, excludingUserId || null],
    );
    return result.rows.map(row => row.user_id);
  }

  async syncEvents(userId: string, after: number, limit: number): Promise<SyncResult> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<{
        id: string | number; event_type: SyncEvent["type"]; conversation_id: string;
        payload: Record<string, unknown>; message_id: string;
      }>(
        "SELECT id, event_type, conversation_id, payload, message_id FROM message_events " +
        "WHERE user_id = $1 AND id > $2 ORDER BY id ASC LIMIT $3",
        [userId, after, limit],
      );
      const events: SyncEvent[] = [];
      const notifyUserIds = new Set<string>();
      for (const row of result.rows) {
        let payload = row.payload;
        if (row.event_type === "message.created") {
          let updated = await client.query<DbMessage>(
            "UPDATE messages SET received_at = now() WHERE id = $1 AND sender_id <> $2 AND received_at IS NULL " +
            "RETURNING id, client_message_id, seq, conversation_id, sender_id, body, created_at, received_at, read_at",
            [row.message_id, userId],
          );
          const firstReceipt = !!updated.rows[0];
          if (!updated.rows[0]) {
            updated = await client.query<DbMessage>(
              "SELECT id, client_message_id, seq, conversation_id, sender_id, body, created_at, received_at, read_at FROM messages WHERE id = $1",
              [row.message_id],
            );
          }
          const message = updated.rows[0];
          if (message) {
            const mapped = mapMessage(message);
            const oldMessage = (payload.message || {}) as Record<string, unknown>;
            payload = { ...payload, message: { ...oldMessage, ...mapped, status: mapped.status } };
            if (firstReceipt && message.sender_id !== userId && !message.read_at) {
              await client.query(
                "INSERT INTO message_events(user_id, event_type, conversation_id, message_id, payload) " +
                "VALUES($1, 'message.status', $2, $3, $4::jsonb)",
                [message.sender_id, message.conversation_id, message.id, JSON.stringify({
                  clientMessageId: message.client_message_id, conversationId: message.conversation_id,
                  status: "received", serverSeq: Number(message.seq),
                })],
              );
              notifyUserIds.add(message.sender_id);
            }
          }
        }
        events.push({ id: Number(row.id), type: row.event_type, conversationId: row.conversation_id, payload });
      }
      await client.query("COMMIT");
      return {
        events,
        cursor: events.length ? events[events.length - 1].id : after,
        notifyUserIds: [...notifyUserIds],
      };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async markRead(userId: string, conversationId: string, throughSeq: number) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const member = await client.query(
        "SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2",
        [conversationId, userId],
      );
      if (!member.rowCount) throw Object.assign(new Error("No tienes acceso a esta conversación."), { statusCode: 404 });
      const changed = await client.query<DbMessage>(
        "UPDATE messages SET read_at = COALESCE(read_at, now()) WHERE conversation_id = $1 AND sender_id <> $2 " +
        "AND seq <= $3 AND received_at IS NOT NULL AND read_at IS NULL " +
        "RETURNING id, client_message_id, seq, conversation_id, sender_id, body, created_at, received_at, read_at",
        [conversationId, userId, throughSeq],
      );
      const notifyUserIds = new Set<string>();
      for (const message of changed.rows) {
        await client.query(
          "INSERT INTO message_events(user_id, event_type, conversation_id, message_id, payload) " +
          "VALUES($1, 'message.status', $2, $3, $4::jsonb)",
          [message.sender_id, conversationId, message.id, JSON.stringify({
            clientMessageId: message.client_message_id, conversationId,
            status: "read", serverSeq: Number(message.seq),
          })],
        );
        notifyUserIds.add(message.sender_id);
      }
      if (changed.rows.length) {
        const lastReadSeq = Math.max(...changed.rows.map(message => Number(message.seq)));
        await client.query(
          "UPDATE conversation_members SET last_read_seq = GREATEST(last_read_seq, $3) WHERE conversation_id = $1 AND user_id = $2",
          [conversationId, userId, lastReadSeq],
        );
      }
      await client.query("COMMIT");
      return { updated: changed.rowCount || 0, notifyUserIds: [...notifyUserIds] };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async participantIds(conversationId: string) {
    const result = await this.pool.query<{ user_id: string }>(
      "SELECT user_id FROM conversation_members WHERE conversation_id = $1",
      [conversationId],
    );
    return result.rows.map(row => row.user_id);
  }

  async close() { await this.pool.end(); }
}
