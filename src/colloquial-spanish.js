// Correct only a few high-confidence Spanish chat spellings before inference.
// The original message stays in the conversation store and is still shown as typed.
function matchCase(source, replacement) {
  if (source === source.toUpperCase()) return replacement.toUpperCase();
  if (source[0] === source[0]?.toUpperCase()) return replacement[0].toUpperCase() + replacement.slice(1);
  return replacement;
}

export function normalizeColloquialSpanish(input) {
  if (typeof input !== 'string' || !input) return input;
  if (/["'`“”‘’]/.test(input)) return input;
  const explicitWhoBrevity = input.match(/^(.*\bdime\s+)(?:quien|quién|kien)(?=\s+\S+(?:\s+\S+)+\s+cortico[.!?]*$)([^\n.!?]{1,120}?)(?:[?])?\s+(cortico)([.!?]*)$/i);
  if (explicitWhoBrevity && explicitWhoBrevity[3] === 'cortico') {
    const question = explicitWhoBrevity[2].replace(/[\s,;:]+$/, '');
    return `${explicitWhoBrevity[1]}quién${question}. Responde brevemente.`;
  }
  const bareWhoBrevity = input.match(/^(.*(?:[.!?]\s+|^))(kien)(?=\s+\S+(?:\s+\S+)+\s+cortico[.!?]*$)([^\n.!?]{1,120}?)(?:\?)?\s+(cortico)([.!?]*)$/i);
  if (bareWhoBrevity && bareWhoBrevity[4] === 'cortico') {
    const question = bareWhoBrevity[3].replace(/[\s,;:]+$/, '').trim();
    return `${bareWhoBrevity[1]}¿Quién ${question}? Responde brevemente.`;
  }
  const eachPersonBrevity = /\bdime\s+(?:q|que)\s+(?:ase|hace)\s+cada\s+uno\s+cortico[.!?]*$/i.test(input);
  if (!eachPersonBrevity && /\b(?:responde|dime|explica|cuenta|hazlo|dilo|resume|describe)\b[^\n.!?]{0,48}\bcortico\b/i.test(input)) return input;
  // “yelo” is a common misspelling of “hielo”. Correct it only when it is
  // lowercase and follows a Spanish article/preposition, so names/brands and
  // English text remain untouched.
  const hasIceSpellingTypo = /\byelo\b/.test(input)
    && /\b(?:el|un|del|con|sobre|de|por|porque|que|q)\s+yelo\b/i.test(input);
  const hasSwollenBatteryTypo = /\b(?:bater[ií]a|cel(?:ular)?|tel[eé]fono|iphone)\b[\s\S]{0,80}\binchad[oa]s?\b/i.test(input);
  const spanish = hasIceSpellingTypo || hasSwollenBatteryTypo || /\b(que|quien|kien|como|cuando|dime|responde|tengo|mi|me|soy|quiero|por|para|vecino|primo)\b/i.test(input);
  if (!spanish) return input;
  const hasClearTypo = hasIceSpellingTypo || hasSwollenBatteryTypo || /\b(?:me\s+yamo|se\s+yama|quien\s+ase|q\s+ase|que\s+ase|kien)\b/i.test(input)
    || /^\s*ola[,\s]+(?:soy|me\s+yamo|me\s+llamo|mi\s+nombre)\b/i.test(input);
  // In advice questions, a final lowercase “cortico” means “keep it brief”.
  // Keep this narrower than “q hago yo”: that phrasing can ask about unknown
  // personal facts, where changing the request can encourage an invented answer.
  const clearAdviceBrevityCue = /\bq\s+hago\s+para\b[^.!?]{0,120}\?/i.test(input);
  let text = input;

  if (hasIceSpellingTypo) text = text.replace(/\byelo\b/g, 'hielo');
  if (hasSwollenBatteryTypo) text = text.replace(/\binchad([oa]s?)\b/gi, match => matchCase(match, `hinchad${match.slice(6)}`));

  // Common, unambiguous first-person/name typos; do not touch bare names.
  text = text.replace(/\b(me)\s+(yamo)\b/gi, (whole, me) => `${me} llamo`);
  text = text.replace(/\b(se)\s+(yama)\b/gi, (whole, se) => `${se} llama`);
  text = text.replace(/\b(quien)\s+(ase)\b/gi, (whole, who, does) =>
    `${matchCase(who, 'quién')} ${matchCase(does, 'hace')}`);
  text = text.replace(/\b(que|q)\s+(ase)\b/gi, (whole, what, does) =>
    `${matchCase(what, 'qué')} ${matchCase(does, 'hace')}`);

  // Short chat forms are expanded only in an explicitly interrogative message.
  if (/[?¿]/.test(text)) {
    // A standalone “q” before punctuation is unambiguous; keep it when it
    // introduces an open-ended verb phrase such as “q hago yo”, where a
    // mistaken interpretation can turn missing information into a claim.
    text = text.replace(/\bq(?=\s*[?])/gi, match => matchCase(match, 'qué'));
    text = text.replace(/\bkien\b/gi, match => matchCase(match, 'quién'));
  }

  // “ola” is a greeting only when followed by a familiar self-introduction.
  text = text.replace(/(^|[\s¿¡])ola(?=,?\s+(?:soy|me llamo|me yamo|mi nombre|kien|quien|quién|que|qué|como|donde)(?=[\s?!,]))/i,
    (whole, prefix) => `${prefix}${matchCase(whole.slice(prefix.length), 'Hola')}`);

  if (eachPersonBrevity) return text.replace(/\s+cortico[.!?]*$/i, '. Responde brevemente.');

  // Treat lowercase “cortico/a” as a brevity request only at the end of a command.
  text = text.replace(/\b(cortico|cortica)\s*[.!?]*$/i, (whole, word) => {
    const request = /\b(dime|responde|explica|cuenta|hazlo|dilo|resume|describe)\b/i.test(text);
    const question = /[?¿]/.test(text) || /\b(quien|qué|que|como|cual|cuando)\b/i.test(text);
    // Preserve a colloquial brevity request when it already follows an explicit
    // command; translating it can alter how the model carries that turn forward.
    if (word !== word.toLowerCase() || request || !(question && (hasClearTypo || clearAdviceBrevityCue))) return whole;
    return 'responde brevemente';
  });
  return text;
}

export function normalizeConversationForModel(messages) {
  const latestUser = messages.findLastIndex(message => message.role === 'user');
  return messages.map((message, index) => {
    if (index !== latestUser) return message;
    const content = String(message.content ?? '');
    const marker = '\n\nSolicitud actual:\n';
    const split = content.lastIndexOf(marker);
    if (split < 0) return { ...message, content: normalizeColloquialSpanish(content) };
    const boundary = split + marker.length;
    return { ...message, content: content.slice(0, boundary) + normalizeColloquialSpanish(content.slice(boundary)) };
  });
}

const LANGUAGE_MARKERS = {
  en: new Set(['about', 'after', 'and', 'are', 'because', 'can', 'could', 'did', 'do', 'does', 'for', 'from', 'how', 'in', 'is', 'it', 'my', 'of', 'on', 'please', 'that', 'the', 'their', 'they', 'this', 'to', 'was', 'we', 'when', 'where', 'which', 'who', 'why', 'with', 'would', 'you', 'your']),
  es: new Set(['al', 'agua', 'como', 'con', 'cuando', 'de', 'del', 'donde', 'el', 'ella', 'ellas', 'ellos', 'es', 'esta', 'este', 'hielo', 'la', 'las', 'lo', 'los', 'mi', 'para', 'pero', 'por', 'porque', 'que', 'se', 'son', 'su', 'sus', 'tiene', 'tienes', 'tu', 'un', 'una', 'uno', 'y', 'yo']),
};

function languageEvidence(text) {
  const words = new Set(String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+/g) ?? []);
  return Object.fromEntries(Object.entries(LANGUAGE_MARKERS).map(([language, markers]) => [
    language,
    [...words].reduce((count, word) => count + Number(markers.has(word)), 0),
  ]));
}

function clearLanguage(evidence) {
  if (evidence.en >= 2 && evidence.en >= evidence.es + 2) return 'en';
  if (evidence.es >= 2 && evidence.es >= evidence.en + 2) return 'es';
  return null;
}

function currentRequest(content) {
  const marker = '\n\nSolicitud actual:\n';
  const markerIndex = String(content).lastIndexOf(marker);
  return markerIndex < 0 ? String(content) : String(content).slice(markerIndex + marker.length);
}

export function addReplyLanguageHint(messages) {
  const lastUser = messages.findLastIndex(message => message.role === 'user');
  if (lastUser < 0 || lastUser !== messages.length - 1) return messages;
  const request = currentRequest(messages[lastUser].content ?? '');
  const normalizedRequest = request.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const translationRequest = /\b(?:translate|translation|traduce|traducir|traduccion|como\s+(?:se\s+dice|digo)|how\s+do\s+you\s+say|say)\b/i.test(normalizedRequest);
  const requestedOtherLanguage = /\b(?:translate|translation|traduce|traducir|traduccion|como\s+(?:se\s+dice|digo)|how\s+do\s+you\s+say|answer|reply|respond|write|responde|contesta|escribe|redacta|say)\b[^.!?\n]{0,100}\b(?:in|into|to|en|al)\s+(?:english|spanish|ingles|espanol)\b/i.test(normalizedRequest);
  if (requestedOtherLanguage) {
    const explicitlyLiteral = /\b(?:literal(?:ly|mente)?|word[\s-]*for[\s-]*word)\b/i.test(normalizedRequest);
    if (!translationRequest || explicitlyLiteral) return messages;
    return messages.map((message, index) => index === lastUser
      ? { ...message, content: `${message.content}\n\nTranslation note: Use natural everyday wording in the requested language; preserve the original meaning and tone.` }
      : message);
  }
  const currentLanguage = clearLanguage(languageEvidence(request));
  if (!currentLanguage) return messages;

  const previous = messages.slice(0, lastUser)
    .filter(message => ['user', 'assistant'].includes(message.role))
    .slice(-6)
    .map(message => clearLanguage(languageEvidence(currentRequest(message.content ?? ''))))
    .filter(Boolean);
  const previousCounts = previous.reduce((counts, language) => ({ ...counts, [language]: counts[language] + 1 }), { en: 0, es: 0 });
  const previousLanguage = previousCounts.en >= 2 && previousCounts.en > previousCounts.es ? 'en'
    : previousCounts.es >= 2 && previousCounts.es > previousCounts.en ? 'es'
      : null;
  if (!previousLanguage || previousLanguage === currentLanguage) return messages;

  const hint = currentLanguage === 'en'
    ? 'Language switch: the latest request is in English. Reply in English and use earlier turns only as context.'
    : 'Cambio de idioma: la solicitud actual está en español. Responde en español y usa los turnos anteriores solo como contexto.';
  return messages.map((message, index) => index === lastUser
    ? { ...message, content: `${message.content}\n\n${hint}` }
    : message);
}

export function addSpeakerPerspectiveHint(messages) {
  const lastUser = messages.findLastIndex(message => message.role === 'user');
  if (lastUser < 0 || lastUser !== messages.length - 1) return messages;
  const message = messages[lastUser];
  const content = String(message.content ?? '');
  const marker = '\n\nSolicitud actual:\n';
  const markerIndex = content.lastIndexOf(marker);
  const request = (markerIndex < 0 ? content : content.slice(markerIndex + marker.length))
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const englishChoice = /\byou\b[\s\S]{0,40}\bor\b[\s\S]{0,25}\b(?:me|i)\b/.test(request)
    || /\b(?:me|i)\b[\s\S]{0,40}\bor\b[\s\S]{0,25}\byou\b/.test(request);
  const spanishChoice = /\btu\b[\s\S]{0,40}\bo\b[\s\S]{0,25}\byo\b/.test(request)
    || /\byo\b[\s\S]{0,40}\bo\b[\s\S]{0,25}\btu\b/.test(request);
  const hasPerspectiveChoice = englishChoice || spanishChoice;
  const asksWho = /\b(?:quien(?:es)?|who|whose)\b/.test(request);
  const recentHistory = messages.slice(Math.max(0, lastUser - 6), lastUser);
  const recentDraftIndex = recentHistory.findLastIndex((item, index) => {
    if (item.role !== 'user' || recentHistory[index + 1]?.role !== 'assistant') return false;
    const earlier = String(item.content ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /\b(?:de mi parte|por mi|en mi nombre|de parte mia|on my behalf|write (?:it )?for me|message for me)\b/.test(earlier);
  });
  const hasRecentUserDraft = recentDraftIndex >= 0;
  const draftText = hasRecentUserDraft
    ? `${recentHistory[recentDraftIndex].content} ${recentHistory[recentDraftIndex + 1].content}`
    : '';
  const attributionWords = text => new Set(String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(?:arrive|arrives|arrived|arriving)\b/g, 'llegar')
    .replace(/\b(?:late|later)\b/g, 'tarde')
    .match(/[a-z0-9]+/g)?.filter(word => word.length >= 4 && !/^(?:about|after|also|that|this|what|when|where|which|while|with|your|from|into|message|draft|write|dime|quien|quienes|quien|para|pero|porque|como|donde|quien|tuve|were|will|would|could|should|them|they|their|there|then|than|have|has|had|does|did|are|was|been|being|user|guardian|guardi[aá]n)$/.test(word)) ?? []);
  const draftWords = attributionWords(draftText);
  const requestWords = attributionWords(request);
  const sharedDraftWords = [...requestWords].filter(word => [...draftWords].some(previous => word === previous || (word.length >= 4 && previous.length >= 4 && word.slice(0, 4) === previous.slice(0, 4))));
  const namesDraft = /\b(?:mensaje|message|borrador|draft|redact|redactaste|wrote)\b/.test(request);
  const asksAboutDraftSpeaker = hasRecentUserDraft && asksWho && (namesDraft || sharedDraftWords.length >= 2);
  if (!hasPerspectiveChoice && !asksAboutDraftSpeaker) return messages;
  if (asksAboutDraftSpeaker) {
    const hint = /\b(?:who|whose)\b/.test(request) && !/\b(?:quien|quienes)\b/.test(request)
      ? 'Draft perspective note: the user asked you to write the previous message on their behalf. In that draft, “I” and first-person actions refer to the user, not Guardian. Answer using the original speaker.'
      : 'Aclaración del borrador: el usuario pidió redactar el mensaje anterior de su parte. En ese borrador, «yo» y las acciones en primera persona se refieren al usuario, no a Guardián. Responde atribuyendo la acción a quien la dijo originalmente.';
    return messages.map((item, index) => index === lastUser
      ? { ...item, content: `${item.content}\n\n${hint}` }
      : item);
  }
  const hint = englishChoice && !spanishChoice
    ? 'Perspective note: in the user’s own messages, “I” refers to the user and “you” to Guardian. In your reply, “I” refers to Guardian and “you” to the user. Attribute facts to their original speaker, even after drafting a message on someone’s behalf.'
    : 'Aclaración de perspectiva: en los mensajes del usuario, «yo» se refiere al usuario y «tú» a Guardián. En tu respuesta, «yo» se refiere a Guardián y «tú» al usuario. Atribuye cada dato a quien lo dijo, incluso después de redactar un mensaje de parte de alguien.';
  return messages.map((item, index) => index === lastUser
    ? { ...item, content: `${item.content}\n\n${hint}` }
    : item);
}
