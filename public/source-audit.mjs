import {documentEvidence} from './citation-check.mjs';
import {answer,localToolAnswer} from './engine.mjs';

// Hold the released configuration constant and vary only the available passages.
export async function auditSources(definition, question, runner=answer, original) {
  if(typeof question!=='string'||!question.trim()||question.length>2000) throw Error('Supply a question of 1–2,000 characters.');
  const baseline=original??await runner(definition,question);
  // Connected weather has no removable local document.
  if(baseline.tool==='weather' && !baseline.citations.some(c=>definition.chunks.some(chunk=>chunk.source===c.source)))return {question,baseline,trials:[]};
  const sources=verifiedSources(definition.chunks,baseline,definition,question);
  const trials=[];
  for(const source of sources){
    const chunks=definition.chunks.filter(chunk=>chunk.source!==source);
    const response=await runner({...definition,chunks},question);
    verifiedSources(chunks,response,definition,question);
    trials.push({source,removedPassages:definition.chunks.length-chunks.length,response,
      sameText:baseline.text===response.text,sameStatus:baseline.status===response.status});
  }
  return {question,baseline,trials};
}

function verifiedSources(chunks,response,definition,question){
  const {evidence,problems}=documentEvidence(chunks,response);
  if(problems.length)throw Error(problems.join(' / '));
  if(response.status==='answered' && !evidence.length){
    const calculated=localToolAnswer(definition,question.trim());
    if(calculated?.status!=='answered' || response.tool!==calculated.tool || response.text!==calculated.text)
      throw Error('Answered without verifiable evidence after source selection.');
  }
  return new Set(evidence.map(c=>c.source));
}

// Follow substitute evidence recursively along one observed sequence of answers.
export async function traceSourceDependency(definition,question,runner=answer){
  if(typeof question!=='string'||!question.trim()||question.length>2000)throw Error('Supply a question of 1–2,000 characters.');
  const rounds=[];
  const withheld=new Set();
  while(true){
    const chunks=definition.chunks.filter(chunk=>!withheld.has(chunk.source));
    const response=await runner({...definition,chunks},question);
    const cited=[...verifiedSources(chunks,response,definition,question)];
    rounds.push({withheld:[...withheld],cited,response});
    if(!['answered','partial'].includes(response.status) || !cited.length)break;
    for(const source of cited)withheld.add(source);
  }
  return {question,rounds};
}
