import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluate} from '../public/engine.mjs';
import {conservationDesk} from '../public/conservation-desk.mjs';

function load(file){
  const bytes=readFileSync(new URL('../'+file,import.meta.url));
  return {sha256:createHash('sha256').update(bytes).digest('hex'),data:JSON.parse(bytes)};
}
const policy=load('examples/conservation-human/policy.json');
const factory=load('evidence/conservation/definition.json');
const human={...policy.data,chunks:factory.data.chunks};
if(process.argv[2]==='--definition'){
  writeFileSync(process.argv[3],JSON.stringify(human,null,2)+'\n',{flag:'wx'});
}else{
  const suite=load('evidence/conservation/evals.json');
  const generated=evaluate(factory.data,suite.data);
  const specified=evaluate(human,suite.data,conservationDesk);
  const rows=generated.map((f,i)=>({id:f.id,kind:f.kind,question:f.question,factory:f,human:specified[i]}));
  const count=predicate=>rows.filter(predicate).length;
  const summary={total:rows.length,factory:count(r=>r.factory.passed),human:count(r=>r.human.passed),
    factoryOnly:count(r=>r.factory.passed&&!r.human.passed),humanOnly:count(r=>!r.factory.passed&&r.human.passed),
    bothPassed:count(r=>r.factory.passed&&r.human.passed),bothFailed:count(r=>!r.factory.passed&&!r.human.passed)};
  console.log(JSON.stringify({inputs:{factory:factory.sha256,policy:policy.sha256,suite:suite.sha256},summary,rows},null,2));
}
