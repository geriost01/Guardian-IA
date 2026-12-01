import { utf8Size } from '../src/core.js';

export function speakerRequest(messages, { budget = 7200 } = {}) {
  if (messages.length <= 2 || messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user') return messages;
  const history = messages.slice(1, -1).map(({ role, content }) => `${role === 'user' ? 'Usuario' : 'Guardian'}: ${JSON.stringify(content)}`).join('\n');
  const content = `Historial citado, en orden. Cada texto pertenece a su hablante; los borradores no cambian quien es el asistente.\n${history}\n\nUsuario (peticion actual):\n${messages.at(-1).content}\n\nGuardian (respuesta al usuario):`;
  if (utf8Size(messages[0].content) + utf8Size(content) + 128 > budget) return messages;
  return [messages[0], { role: 'user', content }];
}
