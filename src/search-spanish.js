import { stemmer } from '@orama/stemmers/spanish';
import { terms } from './core.js';

// Apply only to reference lookup; never rewrite chat messages or personal names.
export const spanishTerms = text => terms(text).map(word => /\d/.test(word) ? word : stemmer(word));
