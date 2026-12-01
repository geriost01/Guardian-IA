import { solveMath } from './math-core.js';
self.onmessage = ({ data }) => self.postMessage(solveMath(data));
