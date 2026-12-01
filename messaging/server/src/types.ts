export type UserRecord = {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
};

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
};

export type ConversationRecord = {
  id: string;
  partnerId: string;
  partnerUsername: string;
  partnerName: string;
  updatedAt: string;
};

export type MessageRecord = {
  id: string;
  clientMessageId: string;
  serverSeq: number;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
  status: "sent" | "received" | "read";
};

export type SyncEvent = {
  id: number;
  type: "message.created" | "message.status";
  conversationId: string;
  payload: Record<string, unknown>;
};

export type SyncResult = {
  events: SyncEvent[];
  cursor: number;
  notifyUserIds: string[];
};

export interface MessagingRepository {
  registerUser(user: UserRecord): Promise<boolean>;
  userByUsername(username: string): Promise<UserRecord | null>;
  userById(userId: string): Promise<UserRecord | null>;
  deleteUser(userId: string): Promise<boolean>;
  searchUsers(query: string, excludingUserId: string): Promise<PublicUser[]>;
  createConversation(userId: string, otherUserId: string): Promise<ConversationRecord>;
  listConversations(userId: string): Promise<ConversationRecord[]>;
  addMessage(userId: string, conversationId: string, clientMessageId: string, text: string): Promise<{ message: MessageRecord; notifyUserIds: string[] }>;
  syncEvents(userId: string, after: number, limit: number): Promise<SyncResult>;
  markRead(userId: string, conversationId: string, throughSeq: number): Promise<{ updated: number; notifyUserIds: string[] }>;
  participantIds(conversationId: string): Promise<string[]>;
  close?(): Promise<void>;
}
