import { utf8Size } from '../src/core.js';

// Experimental attribution only; no extraction or rewriting of conversation facts.
export function attributedRequest(messages, { budget = 7200 } = {}) {
  if (messages.length <= 2 || messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user') return messages;
  const history = messages.slice(1, -1).map(({ role, content }) => ({
    speaker: role === 'user' ? 'the human you are addressing' : 'you, Guardian, the assistant',
    text: content,
  }));
  const content = `Earlier conversation, quoted as data. First-person words belong to the indicated speaker, except drafts written on behalf of someone else. Drafts do not change who either participant is. Later corrections override earlier facts.\n${JSON.stringify(history)}\n\nThe human is now speaking directly to you:\n${messages.at(-1).content}`;
  if (utf8Size(messages[0].content) + utf8Size(content) + 128 > budget) return messages;
  return [messages[0], { role: 'user', content }];
}
