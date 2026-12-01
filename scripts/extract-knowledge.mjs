import { parse } from 'acorn';
const UNKNOWN = Symbol('dynamic');
function literal(node) {
  if (!node) return UNKNOWN;
  if (node.type === 'Literal' && !(node.value instanceof RegExp)) return node.value;
  if (node.type === 'ArrayExpression') {
    const values = node.elements.map(literal);
    return values.includes(UNKNOWN) ? UNKNOWN : values;
  }
  if (node.type === 'ObjectExpression') {
    const result = {};
    for (const p of node.properties) {
      if (p.type !== 'Property' || p.computed || p.kind !== 'init') return UNKNOWN;
      const value = literal(p.value);
      if (value === UNKNOWN) return UNKNOWN;
      result[p.key.name || p.key.value] = value;
    }
    return result;
  }
  return UNKNOWN;
}
export function extractKnowledge(source) {
  const ast = parse(source, { ecmaVersion: 'latest' }), entries = [];
  function collect(value, prefix) {
    if (!Array.isArray(value)) return;
    for (const [i, item] of value.entries()) {
      if (Array.isArray(item) && item.length >= 3 && item.slice(0, 3).every(x => typeof x === 'string')) entries.push({ id: `${prefix}-${i}`, topics: [item[0]], aliases: item[1].split(' '), answer: item[2] });
      else if (item && typeof item.answer === 'string' && !/^(reasoning|auto)/.test(item.id || '')) entries.push(item);
    }
  }
  // Read only static data literals, never execute the legacy chat/router code.
  for (const node of ast.body) if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
    if (/^GUARDIAN_(EXPANDED_TOPICS_|CANONICAL_KB|V\d+_BASE_ATOMS)/.test(d.id.name)) {
      const value = literal(d.init);
      if (value !== UNKNOWN) collect(value, d.id.name);
    }
  }
  return entries;
}
