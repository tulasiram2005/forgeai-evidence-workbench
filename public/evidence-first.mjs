import {recordLookup} from './record-lookup.mjs';
import {answer,localToolAnswer,withPointers} from './engine.mjs';
const canonical=s=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function strictAnswer(def,question,explain=false){
  const toolResponse=localToolAnswer(def,question.trim());
  if(toolResponse)return toolResponse;
  const lookup=recordLookup(def,question);
  if(lookup)return lookup;
  const q=canonical(question);
  if(['which one','what about it'].includes(q))return answer(def,question);
  // Explicit topic requests can be verified as exact labels in the index.
  const label=q.replace(/^(?:what are the details for|give the source wording for|explain|describe|summarize) /,'');
  const matches=def.chunks.filter(c=>(!c.row||def.tools?.includes('csv_lookup'))&&canonical(c.topic)===label);
  if(matches.length===1){
    const {id,source,text}=matches[0];
    return {status:'answered',text,citations:[{id,source,text}]};
  }
  const response=withPointers({status:'refused',text:'I could not confirm an answer. Inspect the closest source passages.',citations:[]},def.chunks,question);
  if(explain===true)response.withheldReason=matches.length
    ? 'Several passages have this exact topic label. This build requires a single match.'
    : 'This build requires an exact topic label for this lookup. No eligible passage had that label.';
  return response;
}
