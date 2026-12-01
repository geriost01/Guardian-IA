const NUMBER_WORDS = {
  es: {
    cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
    veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  },
  en: {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  },
};

function writtenNumbers(text, language) {
  const values = NUMBER_WORDS[language];
  let output = text;
  if (language === 'en') {
    output = output.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/gi, (_, tens, units) => String(values[tens.toLowerCase()] + values[units.toLowerCase()]));
  } else {
    output = output.replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\s+y\s+(uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/gi, (_, tens, units) => String(values[tens.toLowerCase()] + values[units.toLowerCase()]));
  }
  const words = Object.keys(values).sort((a, b) => b.length - a.length).join('|');
  return output.replace(new RegExp(`\\b(?:${words})\\b`, 'gi'), word => String(values[word.toLowerCase()]));
}

function followupArithmetic(text, previousResult) {
  if (!Number.isFinite(previousResult)) return null;
  const patterns = [
    ['es', /^(?:(?:y|entonces)\s+)?(?:ahora\s+)?(?:eso|ese resultado|el resultado|la respuesta)\s+(?:es\s+)?(dividid[oa]\s+(?:entre|por)|multiplicad[oa]\s+por|mas|menos|por|entre)\s+([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))$/i],
    ['es', /^(?:(?:y|entonces)\s+)?ahora\s+(?:lo\s+)?(divido|multiplico|sumo|resto)\s+(?:(?:entre|por)\s+)?([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))$/i],
    ['en', /^(?:(?:and|then)\s+)?(?:now\s+)?(?:that|it|the result|the answer)\s+(?:is\s+)?(divided\s+by|multiplied\s+by|plus|minus|times|over)\s+([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/i],
    ['en', /^(?:(?:and|then)\s+)?now\s+(?:i\s+)?(divide|multiply|add|subtract)\s+(?:it\s+)?(?:by\s+)?([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/i],
  ];
  for (const [language, pattern] of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const operation = match[1].toLowerCase();
    const operator = /^(?:divid|divide|entre|over)/.test(operation) ? '/' :
      /^(?:multiplic|multipl|times|por)/.test(operation) ? '*' :
      /^(?:mas|plus|sum|add)/.test(operation) ? '+' : '-';
    const operand = Number(match[2].replace(',', '.'));
    if (!Number.isFinite(operand)) return null;
    return { operation: 'evaluate', expression: `${previousResult} ${operator} ${operand}`, language };
  }
  return null;
}

function naturalArithmetic(text) {
  const prefixes = [
    ['en', /^(?:what\s+is|what's|whats|how\s+much\s+is|calculate|evaluate)\s+(.+)$/i],
    ['es', /^(?:cuanto\s+(?:es|da|son|suman?)|que\s+resultado\s+da|calcula|evalua)\s+(.+)$/i],
  ];
  let body, language;
  for (const [candidateLanguage, pattern] of prefixes) {
    const match = text.match(pattern);
    if (match) { body = match[1].trim(); language = candidateLanguage; break; }
  }
  if (!body) return null;
  body = writtenNumbers(body, language);

  const percent = body.match(/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(?:%|por\s+ciento|percent)\s+(?:de|del|of)\s*([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))$/i);
  if (percent) return { operation: 'evaluate', expression: `${percent[1]} * ${percent[2]} / 100`.replace(/,/g, '.'), language };

  const expression = body
    .replace(/\b(?:multiplicad[oa]s?\s+por|multiplied\s+by|times)\b/gi, '*')
    .replace(/\b(?:dividid[oa]s?\s+(?:entre|por)|divided\s+by|over)\b/gi, '/')
    .replace(/\b(?:mas|plus)\b/gi, '+')
    .replace(/\b(?:menos|minus)\b/gi, '-')
    .replace(/\b(?:por|entre|x)\b/gi, match => match.toLowerCase() === 'entre' ? '/' : '*')
    .replace(/,/g, '.')
    .trim();
  const operands = expression.match(/(?:\d+(?:\.\d*)?|\.\d+)/g) || [];
  const hasOperation = /[+*/^]/.test(expression) || (expression.includes('-') && operands.length > 1);
  if (!/^[\d.+*/()^\s-]+$/.test(expression) || !hasOperation) return null;
  return { operation: 'evaluate', expression, language };
}

export function mathRequest(input, options = {}) {
  const text = String(input).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/^[¿]+|[?]+$/g, '');
  if (text.length > 400) return null;
  const followup = followupArithmetic(text, options?.previousResult);
  if (followup) return followup;
  const arithmetic = naturalArithmetic(text);
  if (arithmetic) return arithmetic;
  const english = [
    ['solve', /^solve(?: the equation| the system)?\s*:?\s+(.+)$/is],
    ['derivative', /^(?:differentiate|derivative of|calculate the derivative of)\s*:?\s+(.+)$/is],
    ['simplify', /^simplify\s*:?\s+(.+)$/is],
    ['factor', /^(?:factor|factorize|factorise)\s*:?\s+(.+)$/is],
    ['evaluate', /^(?:calculate|evaluate)\s*:?\s+(.+)$/is],
  ];
  const englishConversion = text.match(/^convert\s+(.+?)\s+(?:to|into)\s+([a-zA-Z0-9°/ *^.-]+)$/i);
  if (englishConversion) return { operation: 'convert', expression: englishConversion[1], target: englishConversion[2], language: 'en' };
  for (const [operation, pattern] of english) {
    const match = text.match(pattern);
    if (match) return { operation, expression: match[1], language: 'en' };
  }
  const commands = [
    ['solve', /^(?:resuelve(?: la ecuacion| el sistema)?|soluciona|despeja x)\s*:?\s+(.+)$/is],
    ['derivative', /^(?:deriva|derivada de|calcula la derivada de)\s*:?\s+(.+)$/is],
    ['simplify', /^simplifica\s*:?\s+(.+)$/is],
    ['factor', /^factoriza\s*:?\s+(.+)$/is],
    ['evaluate', /^(?:calcula|cuanto es|evalua)\s*:?\s+(.+)$/is],
  ];
  const conversion = text.match(/^convierte\s+(.+?)\s+(?:a|en)\s+([a-zA-Z0-9°/ *^.-]+)$/i);
  if (conversion) return { operation: 'convert', expression: conversion[1], target: conversion[2] };
  for (const [operation, pattern] of commands) {
    const match = text.match(pattern);
    if (match) return { operation, expression: match[1] };
  }
  if (/^[\dxyz\s.+*/()^=-]+$/i.test(text) && text.includes('=')) return { operation: 'solve', expression: text };
  return null;
}
