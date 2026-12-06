import {strictAnswer} from './evidence-first.mjs';
import {answer} from './engine.mjs';
export async function browserAnswer(def,question,explain=false){
  if(def.runtime?.kind==='conservation-reference-desk')return (await import('./conservation-desk.mjs')).conservationDesk(def,question);
  if(def.runtime?.kind==='evidence-first')return strictAnswer(def,question,explain);
  if(def.retrieval.gate || def.runtime?.kind!=='contextual-minilm')return answer(def,question);
  const {contextualRunner}=await import('./browser-minilm.mjs');
  return (await contextualRunner(def,[question]))(def,question);
}
