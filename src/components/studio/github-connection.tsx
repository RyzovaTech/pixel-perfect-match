import { Github, LockKeyhole, GitBranch, GitPullRequest } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStudio } from '@/lib/studio/store';
import { githubReference } from '@/lib/studio/github-reference';
import { useState } from 'react';
export function GithubConnection({onClose}:{onClose:()=>void}){
 const {current,updateBrief}=useStudio();
 const [url,setUrl]=useState(current.brief.repository);
 const [error,setError]=useState('');
 const save=()=>{const normalized=githubReference(url);if(!normalized){setError('Enter an HTTPS GitHub repository URL, without a token or query string.');return;}updateBrief({repository:normalized});onClose();};
 return <div className="github-connect">
  <div className="flex items-center gap-2"><Github className="size-5"/><strong>GitHub repository</strong><span className="demo-label ml-auto">Not connected</span></div>
  <p className="text-sm text-muted-foreground">Public or private repository. Saving its address does not give Studio access.</p>
  <label className="field"><span className="field-label">Repository URL</span><input aria-label="GitHub repository URL" value={url} onChange={e=>{setUrl(e.target.value);setError('');}} placeholder="https://github.com/owner/repository" disabled={!!current.approved}/></label>
  {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  <div className="github-access-row"><LockKeyhole/><div><strong>Authorize selected repository</strong><p>GitHub App installation and customer permission required.</p></div></div>
  <div className="github-access-row"><GitBranch/><div><strong>Sync from GitHub</strong><p>Read selected branch and pin the source commit.</p></div></div>
  <div className="github-access-row"><GitPullRequest/><div><strong>Push approved changes</strong><p>Separate approval for a Studio branch and pull request.</p></div></div>
  <p className="privacy-note">Live GitHub authorization is not configured. Never paste a personal access token here.</p>
  <Button disabled={!!current.approved||!url.trim()} onClick={save} className="w-full">Save repository reference</Button>
 </div>;
}
