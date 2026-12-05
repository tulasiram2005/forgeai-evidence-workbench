// A citation is authentic only within the index used for this particular run.
export function documentEvidence(chunks, response) {
  const index=new Map(chunks.map(chunk=>[chunk.id,chunk]));
  const evidence=[];
  const problems=[];
  function inspect(part){
    if(!part || typeof part!=='object' || (part.citations!=null && !Array.isArray(part.citations)) || (part.parts!=null && !Array.isArray(part.parts))){
      problems.push('Invalid response evidence structure.');
      return;
    }
    for(const cite of part.citations ?? []){
      if(!cite || typeof cite!=='object'){
        problems.push('Invalid citation record.');
        continue;
      }
      const chunk=index.get(cite.id);
      if(!chunk || chunk.source!==cite.source || chunk.text!==cite.text){
        problems.push('Citation does not match an indexed passage: '+cite.source+' '+cite.id);
      }else evidence.push(chunk);
    }
    for(const child of part.parts ?? [])inspect(child);
  }
  inspect(response);
  return {evidence,problems};
}
