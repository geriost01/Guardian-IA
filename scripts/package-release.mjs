import { readFile, readdir, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { zipSync, unzipSync } from 'fflate';
import assert from 'node:assert/strict';

const destination=process.argv[2];
if(!destination)throw Error('Usage: node scripts/package-release.mjs OUTPUT_DIRECTORY');
const root=resolve('dist'), release=JSON.parse(await readFile(join(root,'release.json'),'utf8'));
const output=join(resolve(destination),`Guardian-${release.version}.zip`);
try{await access(output);throw Error('Package already exists; preserve the original artifact.');}catch(e){if(e.code!=='ENOENT')throw e;}
const entries={};
async function walk(relative=''){
  for(const item of await readdir(join(root,relative),{withFileTypes:true})){
    const name=relative?`${relative}/${item.name}`:item.name;
    if(item.isDirectory())await walk(name);
    else if(item.isFile())entries[name]=new Uint8Array(await readFile(join(root,name)));
    else throw Error('Unexpected non-regular artifact: '+name);
  }
}
await walk();assert(entries['index.html']);assert(entries['_headers']);
const bytes=zipSync(entries,{level:6}), verified=unzipSync(bytes);
assert.deepEqual(Object.keys(verified).sort(),Object.keys(entries).sort());
for(const name of Object.keys(entries))assert.deepEqual(verified[name],entries[name]);
await mkdir(resolve(destination),{recursive:true});await writeFile(output,bytes,{flag:'wx'});
console.log(JSON.stringify({output,version:release.version,files:Object.keys(entries).length,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
