import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { KnowledgeIndex, normalizeEntry } from '../src/core.js';
import { KnowledgeIndex as PreviousIndex } from '../.local/context-optimization/core-original.js';
import { spanishTerms } from '../src/search-spanish.js';

const entries=JSON.parse(await readFile('dist/knowledge/base.json','utf8')).map(e=>normalizeEntry(e,e.source||'Base local'));
const options={tokenize:spanishTerms,expandKeywordsOnly:true};
const indexed=new KnowledgeIndex(entries,options), fullScan=new PreviousIndex(entries,options);
const queries=[...entries.filter((_,i)=>i%5===0).map(e=>e.title), 'ola q hago si mi carro no arranca','What materials do I need?','terminoausentesincoincidencias'];
for(const query of queries)assert.deepEqual(indexed.search(query,2),fullScan.search(query,2));
const rounds=[];
for(let round=0;round<6;round++)for(const variant of round%2?['indexed','fullScan']:['fullScan','indexed']){
  const index=variant==='indexed'?indexed:fullScan;
  const start=performance.now();for(const query of queries)index.search(query,2);
  rounds.push({round,variant,totalMs:performance.now()-start});
}
const median=a=>{a.sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;};
const medianMs=Object.fromEntries(['indexed','fullScan'].map(v=>[v,median(rounds.filter(r=>r.variant===v).map(r=>r.totalMs))]));
const result={at:new Date().toISOString(),documents:entries.length,queries:queries.length,exactResultsEqual:true,method:'Same scoring/tokenization; indexed candidate selection versus all-document scoring. Six alternating rounds, local Node CPU. Excludes model generation.',medianMs,rounds};
await writeFile('.local/retrieval-index-benchmark.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
