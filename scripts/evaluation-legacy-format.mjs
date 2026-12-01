import { utf8Size } from '../src/core.js';

// Put fixed instructions before the append-only transcript so later turns reuse
// them too. Keep a short response cue after the JSON for instruction following.
export function legacyQuotedRequest(messages, { budget = 7200 } = {}) {
  if (messages.length <= 2 || messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user') return messages;
  const history = messages.slice(1).map(({ role, content }) => ({ role, content }));
  const content = `Conversacion en orden. Cada texto pertenece a su autor; un borrador por encargo no cambia su identidad.\nResponde al ultimo mensaje del usuario, sin continuar el registro JSON.\n${JSON.stringify(history)}\n\nRespuesta:`;
  // JSON escaping can expand control characters. Preserve the original bounded input then.
  if (utf8Size(messages[0].content) + utf8Size(content) + 128 > budget) return messages;
  return [messages[0], { role: 'user', content }];
}
