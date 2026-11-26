/** A reference is not an authorization. Never put a token in a repository URL. */
export function githubReference(value:string):string|null{
 try{
  const url=new URL(value.trim());
  if(url.protocol!=='https:'||url.hostname!=='github.com'||url.port||url.username||url.password||url.search||url.hash)return null;
  const parts=url.pathname.replace(/\/$/,'').split('/').slice(1);
  if(parts.length!==2||!parts[0]||!parts[1])return null;
  const owner=parts[0],repo=parts[1].replace(/\.git$/,'');
  if(!/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/.test(owner)||!/^[a-zA-Z0-9_.-]{1,100}$/.test(repo)||repo==='.'||repo==='..')return null;
  return 'https://github.com/'+owner+'/'+repo;
 }catch{return null;}
}
