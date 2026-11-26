import { createFileRoute } from '@tanstack/react-router';
import {useStudio} from '@/lib/studio/store';
import {Button} from '@/components/ui/button';
export const Route=createFileRoute('/settings')({component:Settings});
function Settings(){const {theme,setTheme,clearDrafts}=useStudio();return <main className="page-content"><h2>Settings</h2><p className="page-lead">Local guest workspace</p><div className="settings-row"><span>Appearance</span><Button variant="outline" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>Switch to {theme==='dark'?'light':'dark'} mode</Button></div><div className="settings-row"><span>Local drafts</span><Button variant="outline" onClick={()=>{if(window.confirm('Delete all local drafts?'))clearDrafts()}}>Clear drafts</Button></div></main>}
