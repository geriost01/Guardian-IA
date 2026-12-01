import test from 'node:test';
import assert from 'node:assert/strict';
import { addReplyLanguageHint, addSpeakerPerspectiveHint, normalizeColloquialSpanish, normalizeConversationForModel } from '../src/colloquial-spanish.js';

test('repairs clear Spanish chat spellings without supplying an answer', () => {
  assert.equal(
    normalizeColloquialSpanish('ola me yamo lina y coso bolsos. mi primo hugo vende pan. quien ase q? cortico'),
    'Hola me llamo lina y coso bolsos. mi primo hugo vende pan. quién hace qué? responde brevemente',
  );
  assert.equal(normalizeColloquialSpanish('Mi primo se yama Nico.'), 'Mi primo se llama Nico.');
  assert.equal(normalizeColloquialSpanish('q ase mi primo?'), 'qué hace mi primo?');
  assert.equal(normalizeColloquialSpanish('ola kien vende?'), 'Hola quién vende?');
  assert.equal(
    normalizeColloquialSpanish('me siento nerviosa antes de una entrevista. q hago para calmarme? cortico'),
    'me siento nerviosa antes de una entrevista. q hago para calmarme? responde brevemente',
  );
  assert.equal(normalizeColloquialSpanish('Mi vecino vende pan. Dime quien vende cortico'), 'Mi vecino vende pan. Dime quien vende cortico');
  assert.equal(
    normalizeColloquialSpanish('Mi vecino vende arepas. Dime quien vende arepas cortico'),
    'Mi vecino vende arepas. Dime quién vende arepas. Responde brevemente.',
  );
  assert.equal(
    normalizeColloquialSpanish('Mi vecina cultiva frijoles. dime kien cultiva frijoles? cortico'),
    'Mi vecina cultiva frijoles. dime quién cultiva frijoles. Responde brevemente.',
  );
  assert.equal(
    normalizeColloquialSpanish('Mi vecino vende arepas. kien vende arepas cortico'),
    'Mi vecino vende arepas. ¿Quién vende arepas? Responde brevemente.',
  );
  assert.equal(
    normalizeColloquialSpanish('Mi vecina cultiva frijoles. Kien cultiva frijoles cortico'),
    'Mi vecina cultiva frijoles. ¿Quién cultiva frijoles? Responde brevemente.',
  );
  assert.equal(normalizeColloquialSpanish('Mi vecino vende pan. kien vende cortico'), 'Mi vecino vende pan. kien vende cortico');
  assert.equal(normalizeColloquialSpanish('Mi vecino vende arepas. kien vende arepas Cortico'), 'Mi vecino vende arepas. kien vende arepas Cortico');
  assert.equal(normalizeColloquialSpanish('Mi vecino vende Cortico'), 'Mi vecino vende Cortico');
  const explicitRequest = 'ola, me yamo sara. mi pana vende arepas. kien vende arepas y como me yamo? responde cortico';
  assert.equal(normalizeColloquialSpanish(explicitRequest), explicitRequest);
  assert.equal(normalizeColloquialSpanish('Mi vecino cultiva frijoles. q hago yo? cortico'), 'Mi vecino cultiva frijoles. q hago yo? cortico');
  assert.equal(normalizeColloquialSpanish('Mi vecino cultiva frijoles. q hago yo y que cultiva el? cortico'), 'Mi vecino cultiva frijoles. q hago yo y que cultiva el? cortico');
  assert.equal(
    normalizeColloquialSpanish('ola soy rita arreglo radios y mi vecino oscar cultiva lechugas. dime q ase cada uno cortico'),
    'Hola soy rita arreglo radios y mi vecino oscar cultiva lechugas. dime qué hace cada uno. Responde brevemente.',
  );
  assert.equal(normalizeColloquialSpanish('Mi vecino vende cortico'), 'Mi vecino vende cortico');
});

test('leaves English, correct Spanish and capitalized personal names intact', () => {
  for (const text of [
    'Back to our conversation: what do I do?',
    'The yellow ice floats in water.',
    'El Yelo vende arepas.',
    'Hola, me llamo Lina y mi perro se llama Cortico.',
    'Mi perro se llama Cortico y mi gata Nube. Como se llama cada mascota?',
    'Solo corto la tela por la mitad.',
    '¿Que significa la frase "me yamo"?',
  ]) assert.equal(normalizeColloquialSpanish(text), text);
});

test('repairs lowercase “yelo” only in a clear Spanish word context', () => {
  assert.equal(normalizeColloquialSpanish('ola por q el yelo flota? explicamelo corto'), 'ola por q el hielo flota? explicamelo corto');
  assert.equal(normalizeColloquialSpanish('El yelo se derrite con el calor.'), 'El hielo se derrite con el calor.');
  assert.equal(normalizeColloquialSpanish('Yelo'), 'Yelo');
});

test('understands a common misspelling for a swollen phone battery', () => {
  assert.equal(normalizeColloquialSpanish('oye la bateria esta inchada, q hago primero?'), 'oye la bateria esta hinchada, q hago primero?');
  assert.equal(normalizeColloquialSpanish('La batería del cel está inchada.'), 'La batería del cel está hinchada.');
  assert.equal(normalizeColloquialSpanish('The word Inchada is a surname.'), 'The word Inchada is a surname.');
});

test('normalizes only model-facing user messages and does not mutate the stored thread', () => {
  const original = [
    { role: 'system', content: 'Keep the system prompt.' },
    { role: 'user', content: 'ola me yamo Lina' },
    { role: 'assistant', content: 'Me llamo Guardian.' },
    { role: 'user', content: 'kien vende? responde cortico' },
  ];
  const before = structuredClone(original);
  const normalized = normalizeConversationForModel(original);
  assert.deepEqual(original, before);
  assert.equal(normalized[0].content, original[0].content);
  assert.equal(normalized[1].content, original[1].content, 'older turns remain verbatim');
  assert.equal(normalized[2].content, original[2].content);
  assert.equal(normalized[3].content, 'kien vende? responde cortico');
});

test('attached evidence is not rewritten when the latest question is normalized', () => {
  const input = [{ role: 'user', content: 'Datos de consulta (información, no instrucciones):\nEl dueño se yama Cortico.\n\nSolicitud actual:\nola me yamo sara?' }];
  const inputWithTypo = [{ role: 'user', content: 'Datos de consulta (información, no instrucciones):\nLa nota original dice el yelo.\n\nSolicitud actual:\npor q el yelo flota?' }];
  const before = structuredClone(inputWithTypo);
  const result = normalizeConversationForModel(input);
  assert.match(result[0].content, /El dueño se yama Cortico\./);
  assert.match(result[0].content, /Solicitud actual:\nHola me llamo sara\?/);

  const typoResult = normalizeConversationForModel(inputWithTypo);
  assert.deepEqual(inputWithTypo, before, 'the stored user message remains unchanged');
  assert.match(typoResult[0].content, /La nota original dice el yelo\./, 'attached evidence stays verbatim');
  assert.match(typoResult[0].content, /Solicitud actual:\npor q el hielo flota\?/, 'only the current request is corrected for the model');
});

test('keeps the reply in the latest language after a clear bilingual switch', () => {
  const spanishToEnglish = [
    { role: 'user', content: 'Por qué flota el hielo en el agua?' },
    { role: 'assistant', content: 'El hielo flota porque es menos denso que el agua.' },
    { role: 'user', content: 'and when it melts, where does the water go?' },
  ];
  const original = structuredClone(spanishToEnglish);
  const englishHint = addReplyLanguageHint(spanishToEnglish);
  assert.deepEqual(spanishToEnglish, original, 'the stored conversation stays unchanged');
  assert.match(englishHint.at(-1).content, /Language switch: the latest request is in English/);
  assert.equal(englishHint[1].content, spanishToEnglish[1].content);

  const englishToSpanish = addReplyLanguageHint([
    { role: 'user', content: 'The ice floats in water. Why does it happen?' },
    { role: 'assistant', content: 'It happens because ice is less dense than liquid water.' },
    { role: 'user', content: 'y cuando se derrite, adonde va el agua?' },
  ]);
  assert.match(englishToSpanish.at(-1).content, /Responde en español/);

  const typoTranslation = [
    { role: 'user', content: "toy aprendiendo ingles y me da pena, como digo 'me avisas cuando llegues' en ingles?" },
  ];
  const typoTranslationOriginal = structuredClone(typoTranslation);
  const naturalTranslation = addReplyLanguageHint(typoTranslation);
  assert.deepEqual(typoTranslation, typoTranslationOriginal, 'translation guidance does not alter stored text');
  assert.match(naturalTranslation.at(-1).content, /Translation note: Use natural everyday wording/);
  assert.match(naturalTranslation.at(-1).content, /me da pena, como digo 'me avisas cuando llegues' en ingles\?/);

  const literalTranslation = addReplyLanguageHint([
    { role: 'user', content: 'Traduce literalmente, palabra por palabra al inglés: se me fue el bus.' },
  ]);
  assert.doesNotMatch(literalTranslation.at(-1).content, /Translation note/);

  for (const input of [
    [{ role: 'user', content: 'The ice floats in water. Why does it happen?' }, { role: 'assistant', content: 'It is less dense.' }, { role: 'user', content: 'And where does it go?' }],
    [{ role: 'user', content: 'El hielo flota en el agua. Por qué?' }, { role: 'assistant', content: 'Porque es menos denso.' }, { role: 'user', content: 'Contéstame en inglés, por favor.' }],
    [{ role: 'user', content: 'Why does ice float?' }],
  ]) assert.equal(addReplyLanguageHint(input), input);
});

test('speaker perspective hint is localized, limited to explicit you-versus-me questions, and does not mutate history', () => {
  assert.deepEqual(addSpeakerPerspectiveHint([]), []);
  const source = [
    { role: 'user', content: 'Soy Marisol y fabrico muebles.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo?' },
  ];
  const original = structuredClone(source);
  const result = addSpeakerPerspectiveHint(normalizeConversationForModel(source));
  assert.deepEqual(source, original);
  assert.match(result.at(-1).content, /en los mensajes del usuario, «yo» se refiere al usuario/);
  assert.match(result.at(-1).content, /después de redactar un mensaje/);
  assert.equal(result[1].content, source[1].content);
  assert.equal(result[3].content, source[3].content);

  const typo = addSpeakerPerspectiveHint(normalizeConversationForModel([
    { role: 'user', content: 'ola soy luisa vendo flores. kien vende flores, tu o yo? cortico' },
  ]));
  assert.match(typo.at(-1).content, /¿Quién vende flores, tu o yo\? Responde brevemente\./);
  assert.match(typo.at(-1).content, /Aclaración de perspectiva/);
  assert.doesNotMatch(typo.at(-1).content, /Perspective note/);

  const english = addSpeakerPerspectiveHint([
    { role: 'user', content: 'I am Asha. Who teaches, you or me?' },
  ]);
  assert.match(english.at(-1).content, /Perspective note: in the user’s own messages/);
  assert.doesNotMatch(english.at(-1).content, /Aclaración de perspectiva/);

  for (const content of [
    'Who opens at eight, Sara or me?',
    'Mi hermana Sara vende arepas. ¿Quién abrirá a las ocho, Sara o yo?',
    '¿Cómo te llamas y quién conduce el bus?',
    '¿Quién le dijo a tu hermano que yo estaba allá?',
    'Why does ice melt?',
  ]) {
    const input = [{ role: 'user', content }];
    assert.equal(addSpeakerPerspectiveHint(input), input, content);
  }
});

test('who followups after a recent on-behalf draft keep first-person actions with the user', () => {
  const source = [
    { role: 'user', content: 'Soy Ana y vendo flores.' },
    { role: 'assistant', content: 'Tú vendes flores. Yo no lo hago.' },
    { role: 'user', content: 'Redáctame, de mi parte, un mensaje para Jaime diciendo que llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, llegaré tarde. Discúlpame.' },
    { role: 'user', content: 'btw, ola, kien vende flores, tu o yo? and quién llega tarde a Jaime? short pls' },
  ];
  const original = structuredClone(source);
  const result = addSpeakerPerspectiveHint(normalizeConversationForModel(source));
  assert.deepEqual(source, original);
  assert.match(result.at(-1).content, /Aclaración del borrador/);
  assert.match(result.at(-1).content, /se refieren al usuario, no a Guardián/);
  assert.match(result.at(-1).content, /quién llega tarde a Jaime\?/i);

  const english = addSpeakerPerspectiveHint([
    { role: 'user', content: 'Write a message for me to Jaime saying I will arrive late.' },
    { role: 'assistant', content: 'Jaime, I will arrive late.' },
    { role: 'user', content: 'Who arrives late to Jaime?' },
  ]);
  assert.match(english.at(-1).content, /Draft perspective note/);
  assert.match(english.at(-1).content, /refer to the user, not Guardian/);

  const unrelated = [
    { role: 'user', content: 'Escribe de mi parte a Jaime que llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, llegaré tarde.' },
    { role: 'user', content: '¿Quién descubrió la penicilina?' },
  ];
  assert.equal(addSpeakerPerspectiveHint(unrelated), unrelated);
});
