import test from 'node:test';
import assert from 'node:assert/strict';
import { KnowledgeIndex } from '../src/core.js';

test('inverted retrieval equals a full scan including ties, expansion and unknown queries', () => {
  const entries=Array.from({length:120},(_,i)=>({id:String(i),title:`Grupo ${i%7}`,keywords:`tema${i%11}`,text:`dato${i%23} palabra${i%13} ${'repetido '.repeat(i%5)}`,anchorFallback:i%3===0}));
  for(const expandKeywordsOnly of [false,true]){
    const indexed=new KnowledgeIndex(entries,{expandKeywordsOnly});
    const scan=new KnowledgeIndex(entries,{expandKeywordsOnly});
    scan.postings={get:()=>entries.map((_,i)=>i)};
    for(const query of ['tema1','dato7 palabra2','repetido','ausente','Grupo 2','tema5 repetido palabra3',''])
      for(const limit of [1,3,120])for(const minScore of [0,2,5])
        assert.deepEqual(indexed.search(query,limit,minScore),scan.search(query,limit,minScore));
  }
});
