// A citation is authentic only within the index used for this particular run.
export function documentEvidence(chunks, response) {
  const index=new Map(chunks.map(chunk=>[chunk.id,chunk]));
  const evidence=[];
  const problems=[];
  function inspect(part){
    for(const cite of part.citations ?? []){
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
