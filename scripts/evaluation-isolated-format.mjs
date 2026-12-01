import { utf8Size } from '../src/core.js';

// An experimental input format, never a table of expected answers.
export function isolatedRequest(messages, { budget = 7200 } = {}) {
  if (messages.length <= 2 || messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user') return messages;
  const history = messages.slice(1, -1).map(({ role, content }) => ({ role, content }));
  const content = `Historial anterior citado; cada texto pertenece a su autor:\n${JSON.stringify(history)}\n\nPeticion actual del usuario, fuera del historial:\n${messages.at(-1).content}`;
  if (utf8Size(messages[0].content) + utf8Size(content) + 128 > budget) return messages;
  return [messages[0], { role: 'user', content }];
}
