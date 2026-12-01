// buildMessages already bounds the context and preserves each speaker. Let the
// model's own chat template encode these roles; quoting the entire conversation
// inside a user message weakens authorship and adds avoidable prompt processing.
export function formatConversation(messages) {
  return messages;
}
