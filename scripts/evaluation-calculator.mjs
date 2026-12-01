import { solveMath } from '../src/math-core.js';
import { calculateClock } from './evaluation-clock.mjs';

// Experimental inference tool. No test questions or expected answers enter the prompt.
export const calculatorTools = [{
  type: 'function',
  function: {
    name: 'calculate',
    description: 'Calcula operaciones numericas y horarios sin internet. Para horarios acepta HH:MM +/- cantidad minutes u hours; HH:MM - HH:MM devuelve minutos del mismo dia. Para comparar cantidades, calcula su diferencia. Usa datos vigentes, no inventa datos.',
    parameters: {
      type: 'object',
      properties: { expression: { type: 'string', description: 'Operacion numerica con +, -, *, /, parentesis; o expresion de horario HH:MM +/- duracion en minutes u hours.' } },
      required: ['expression'], additionalProperties: false,
    },
  },
}];

export const calculatorInstruction = ' Cuando necesites calcular cantidades, diferencias u horarios, utiliza calculate con los datos vigentes antes de responder. Si falta un dato necesario, pregunta. Explica el resultado brevemente sin mostrar llamadas internas.';

export function completionAccumulator() {
  let content = '', finishReason = null, usage, timings;
  const calls = new Map();
  return {
    accept(chunk) {
      usage = chunk.usage || usage;
      timings = chunk.timings || timings;
      const choice = chunk.choices?.[0];
      if (!choice) return;
      finishReason = choice.finish_reason || finishReason;
      content += choice.delta?.content || '';
      for (const delta of choice.delta?.tool_calls || []) {
        if (!Number.isInteger(delta.index) || delta.index < 0 || delta.index > 3) throw Error('Invalid streamed tool index');
        const call = calls.get(delta.index) || { id: '', type: 'function', function: { name: '', arguments: '' } };
        call.id += delta.id || '';
        call.function.name += delta.function?.name || '';
        call.function.arguments += delta.function?.arguments || '';
        if (call.id.length > 256 || call.function.name.length > 80 || call.function.arguments.length > 1000) throw Error('Excessive streamed tool arguments');
        calls.set(delta.index, call);
      }
    },
    result() {
      const message = { role: 'assistant', content };
      if (calls.size) message.tool_calls = [...calls].sort(([a], [b]) => a - b).map(([, call]) => call);
      return { choices: [{ message, finish_reason: finishReason }], usage, timings };
    },
  };
}

export function executeCalculation(call) {
  if (call?.type !== 'function' || call.function?.name !== 'calculate') return { error: 'Herramienta desconocida.' };
  try {
    if (typeof call.function.arguments !== 'string' || call.function.arguments.length > 1000) throw Error();
    const args = JSON.parse(call.function.arguments);
    if (!args || Array.isArray(args) || Object.keys(args).length !== 1 || typeof args.expression !== 'string') throw Error();
    const result = calculateClock(args.expression) || solveMath({ operation: 'evaluate', expression: args.expression });
    return result ? { result } : { error: 'Expresion no admitida. Usa numeros y operaciones matematicas, sin codigo ni variables.' };
  } catch { return { error: 'Argumentos invalidos. Se requiere un objeto JSON con expression.' }; }
}

export async function answerWithCalculator(messages, generate, { maxRounds = 3 } = {}) {
  const dialogue = structuredClone(messages);
  dialogue[0].content += calculatorInstruction;
  const trace = [];
  for (let round = 0; round <= maxRounds; round++) {
    const response = await generate({ messages: dialogue, tools: calculatorTools, tool_choice: round < maxRounds ? 'auto' : 'none' });
    const choice = response.choices?.[0];
    if (!choice) throw Error('Missing completion choice');
    trace.push({ response });
    const calls = choice.message.tool_calls || [];
    if (!calls.length) return { response, trace };
    if (round === maxRounds || calls.length > 4 || choice.finish_reason === 'length') throw Error('Incomplete or excessive tool calls');
    if (calls.some(call => typeof call.id !== 'string' || !call.id) || new Set(calls.map(call => call.id)).size !== calls.length) throw Error('Invalid tool call identifiers');
    dialogue.push(choice.message);
    trace.at(-1).calculations = calls.map(call => ({ id: call.id, ...executeCalculation(call) }));
    for (const calculation of trace.at(-1).calculations) {
      const { id, ...result } = calculation;
      dialogue.push({ role: 'tool', tool_call_id: id, content: JSON.stringify(result) });
    }
  }
  throw Error('Tool round limit exceeded');
}
