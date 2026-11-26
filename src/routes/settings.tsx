import { createFileRoute } from '@tanstack/react-router';
import {useState} from 'react';
import {useStudio} from '@/lib/studio/store';
import {Button} from '@/components/ui/button';
import {StudioPwaSettings} from '@/components/studio/pwa-settings';
export const Route=createFileRoute('/settings')({component:Settings});
function Settings(){
 const {theme,setTheme,clearDrafts,clearLocalWorkspace,storageError}=useStudio();
 const [message,setMessage]=useState('');
 return <main className="page-content"><h2>Settings</h2><p className="page-lead">Local guest workspace</p>
 <div className="settings-row"><span>Appearance</span><Button variant="outline" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>Switch to {theme==='dark'?'light':'dark'} mode</Button></div>
 <StudioPwaSettings/>
 <section className="mt-8"><h3 className="text-sm font-semibold">Privacy & local data</h3><p className="text-xs text-muted-foreground mt-2">Drafts and demo orders are stored in this browser, not in a Studio account. Anyone with access to this browser profile may be able to read them. Avoid entering passwords, API keys or confidential source code. Only attachment names and metadata are stored, not file contents.</p>
 <div className="settings-row"><span>Unapproved drafts</span><Button variant="outline" disabled={storageError} onClick={()=>{if(window.confirm('Delete all local drafts?'))clearDrafts()}}>Clear drafts</Button></div>
 <div className="settings-row"><div><h3>All Studio local data</h3><p>Removes drafts, demo orders, feedback and theme settings from this device. Export anything you need first.</p></div><Button variant="outline" onClick={()=>{if(window.confirm('Delete all local Studio projects, demo records and preferences? This cannot be undone.'))setMessage(clearLocalWorkspace()?'Local workspace cleared.':'Could not clear browser storage. Use browser site settings to clear Studio data.')}}>Clear local workspace</Button></div>
 {message&&<p role="status" className="text-xs mt-3">{message}</p>}
 <p className="text-xs text-muted-foreground mt-3">This does not delete any future server-side orders or payment records. No live account or payment service is connected.</p></section></main>;
}
