import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluate} from '../public/engine.mjs';

function load(path){
  const bytes=readFileSync(new URL('../'+path,import.meta.url));
  return {sha256:createHash('sha256').update(bytes).digest('hex'), data:JSON.parse(bytes)};
}

const factory=load('evidence/conservation/definition.json');
const config=load('examples/conservation-comparator/config.json');
const suite=load('evidence/conservation/evals.json');
const manual={...config.data,chunks:factory.data.chunks};
const generated=evaluate(factory.data,suite.data);
const specified=evaluate(manual,suite.data);
const rows=generated.map((result,index)=>({
  id:result.id, question:result.question, kind:result.kind, expectedStatus:result.expectedStatus,
  factory:result, manual:specified[index]
}));
const summary={
  total:rows.length,
  factory:generated.filter(r=>r.passed).length,
  manual:specified.filter(r=>r.passed).length,
  factoryOnly:rows.filter(r=>r.factory.passed&&!r.manual.passed).length,
  manualOnly:rows.filter(r=>!r.factory.passed&&r.manual.passed).length,
  bothPassed:rows.filter(r=>r.factory.passed&&r.manual.passed).length,
  bothFailed:rows.filter(r=>!r.factory.passed&&!r.manual.passed).length
};
console.log(JSON.stringify({summary,inputs:{factory:factory.sha256,manual:config.sha256,suite:suite.sha256},rows},null,2));
