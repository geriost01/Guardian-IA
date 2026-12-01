import { parse, derivative, simplify, format } from 'mathjs';
import nerdamer from 'nerdamer/all.js';

const FUNCTIONS = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'log10', 'exp', 'round', 'floor', 'ceil', 'det', 'inv', 'transpose', 'mean', 'median', 'sum', 'min', 'max']);
const CONSTANTS = new Set(['pi', 'e', 'i']);
const VARIABLES = new Set(['x', 'y', 'z']);
const UNITS = new Set(['m','cm','mm','km','s','ms','min','h','kg','g','mg','L','ml','mL','K','degC','degF','rad','deg','Hz','N','Pa','kPa','J','kJ','W','kW','V','A','ohm']);
const OPERATORS = new Set(['+', '-', '*', '/', '^']);

function checked(expression, { symbolic = false, units = false, polynomial = false } = {}) {
  if (typeof expression !== 'string' || expression.length > 350 || /["'`{}:!<>\\]/.test(expression)) throw Error('unsupported');
  const node = parse(expression);
  let count = 0;
  const variables = new Set();
  node.traverse((child, path, parent) => {
    if (++count > 100) throw Error('too-large');
    if (child.isConstantNode) {
      if (typeof child.value !== 'number' || !Number.isFinite(child.value) || Math.abs(child.value) > 1e12) throw Error('unsupported');
    } else if (child.isSymbolNode) {
      if (parent?.isFunctionNode && path === 'fn' && FUNCTIONS.has(child.name) && !polynomial) return;
      if (symbolic && VARIABLES.has(child.name)) variables.add(child.name);
      else if ((!polynomial && CONSTANTS.has(child.name)) || (units && UNITS.has(child.name))) return;
      else throw Error('unsupported');
    } else if (child.isOperatorNode) {
      if (!OPERATORS.has(child.op)) throw Error('unsupported');
      if (child.op === '^') {
        const power = child.args[1];
        if (!power.isConstantNode || Math.abs(power.value) > (polynomial ? 4 : 100)) throw Error('unsupported');
        if (polynomial && (!Number.isInteger(power.value) || power.value < 0)) throw Error('unsupported');
        if (polynomial) child.args[0].traverse(base => { if (base.isOperatorNode && base.op === '^') throw Error('too-large'); });
      }
      if (polynomial && child.op === '/' && (!child.args[1].isConstantNode || child.args[1].value === 0)) throw Error('unsupported');
    } else if (child.isFunctionNode) {
      if (polynomial || !FUNCTIONS.has(child.fn.name)) throw Error('unsupported');
      if (['round','floor','ceil'].includes(child.fn.name) && child.args.length > 1 && (!child.args[1].isConstantNode || Math.abs(child.args[1].value) > 12)) throw Error('unsupported');
    } else if (child.isArrayNode) {
      if (symbolic || units || child.items.length > 20) throw Error('unsupported');
    } else if (!child.isParenthesisNode) throw Error('unsupported');
  });
  return { node, variables };
}

function numericOutput(value) {
  const text = format(value, { precision: 12 });
  if (/\b(?:Infinity|NaN)\b/.test(text)) throw Error('non-finite');
  if (text.length > 3000) throw Error('too-large');
  return text;
}

export function solveMath(request) {
  if (!request) return null;
  const en = request.language === 'en';
  try {
    const { operation, expression } = request;
    if (operation === 'evaluate') {
      const { node } = checked(expression);
      return `${node.toString()} = ${numericOutput(node.evaluate())}`;
    }
    if (operation === 'convert') {
      const { node } = checked(expression, { units: true });
      checked(request.target, { units: true });
      const quantity = node.evaluate();
      if (!quantity?.isUnit) return null;
      return `${expression} = ${numericOutput(quantity.to(request.target))}`;
    }
    if (operation === 'derivative' || operation === 'simplify' || operation === 'factor') {
      const { node, variables } = checked(expression, { symbolic: true, polynomial: operation === 'factor' });
      if (variables.size > 1) return null;
      const variable = [...variables][0] || 'x';
      if (operation === 'derivative') return `${en ? 'Derivative with respect to' : 'Derivada respecto a'} ${variable}:\n\n${derivative(node, variable).toString()}`;
      if (operation === 'simplify') return simplify(node).toString();
      return nerdamer(`factor(${node.toString({ implicit: 'show' })})`).toString();
    }
    if (operation === 'solve') {
      const equations = expression.split(';').map(s => s.trim());
      if (equations.length > 3) return null;
      const variables = new Set();
      const differences = equations.map(equation => {
        const sides = equation.split('=');
        if (sides.length !== 2 || sides.some(s => !s.trim())) throw Error('unsupported');
        const { node, variables: found } = checked(`(${sides[0]})-(${sides[1]})`, { symbolic: true, polynomial: true });
        for (const variable of found) variables.add(variable);
        return simplify(node);
      });
      const names = [...variables].sort();
      if (!names.length) return differences.every(n => n.evaluate() === 0) ? (en ? 'The equality is true.' : 'La igualdad es verdadera.') : (en ? 'The equality is false.' : 'La igualdad es falsa.');
      const canonical = differences.map(n => `${n.toString({ implicit: 'show' })}=0`);
      if (equations.length === 1 && names.length === 1) {
        const variable = names[0];
        if (differences[0].toString() === '0') return en ? 'The equality holds for every value of the variable.' : 'La igualdad se cumple para cualquier valor de la variable.';
        let fifth = differences[0];
        for (let i = 0; i < 5; i++) fifth = derivative(fifth, variable);
        if (simplify(fifth).toString() !== '0') return null;
        const solutions = nerdamer.solveEquations(canonical[0], variable).map(String);
        if (!solutions.length) return en ? 'The algebra engine found no solutions for this equation.' : 'El motor algebraico no encontró soluciones para esta ecuación.';
        return `${en ? 'Solutions for' : 'Soluciones de'} ${expression}:\n\n${solutions.map(value => `${variable} = ${value}`).join('\n\n')}`;
      }
      if (equations.length !== names.length || names.length < 2) return null;
      // Only linear systems: do not present a partial nonlinear root search as exhaustive.
      for (const node of differences) for (const a of names) for (const b of names) {
        if (simplify(derivative(derivative(node, a), b)).toString() !== '0') return null;
      }
      const solutions = nerdamer.solveEquations(canonical, names);
      return `${en ? 'System solution' : 'Solución del sistema'}:\n\n${solutions.map(([name, value]) => `${name} = ${value}`).join('\n\n')}`;
    }
    return null;
  } catch (error) {
    if (error.message === 'non-finite') return en ? 'The operation has no finite result. Check the values and denominators.' : 'La operación no tiene un resultado finito. Revisa los valores y los denominadores.';
    return null;
  }
}
