import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
interface InstallEvent extends Event { prompt():Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}> }
const PwaContext=createContext<{prompt:InstallEvent|null;installed:boolean;online:boolean;install:()=>Promise<void>}|null>(null);
export function StudioPwaProvider({children}:{children:ReactNode}){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null);
 const [installed,setInstalled]=useState(false);
 const [online,setOnline]=useState(true);
 useEffect(()=>{
  const media=window.matchMedia('(display-mode: standalone)');
  const sync=()=>{setInstalled(media.matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));setOnline(navigator.onLine);};
  const capture=(e:Event)=>{e.preventDefault();setPrompt(e as InstallEvent);};
  const completed=()=>{setInstalled(true);setPrompt(null);};
  sync();window.addEventListener('beforeinstallprompt',capture);window.addEventListener('appinstalled',completed);window.addEventListener('online',sync);window.addEventListener('offline',sync);media.addEventListener('change',sync);
  return()=>{window.removeEventListener('beforeinstallprompt',capture);window.removeEventListener('appinstalled',completed);window.removeEventListener('online',sync);window.removeEventListener('offline',sync);media.removeEventListener('change',sync);};
 },[]);
 async function install(){if(!prompt)return;try{await prompt.prompt();await prompt.userChoice;}catch{/* Browser may refuse the prompt. */}finally{setPrompt(null);}}
 return <PwaContext.Provider value={{prompt,installed,online,install}}>{children}</PwaContext.Provider>;
}
export function StudioPwaSettings(){const context=useContext(PwaContext);if(!context)return null;const {prompt,installed,online,install}=context;
 return <section className="mt-6"><h3 className="text-sm font-semibold">Install Studio</h3><p className="text-xs text-muted-foreground mt-2">{installed?'Studio is running as an installed app.':prompt?'Install the lightweight Studio app.':'Use your browser menu to install or add Studio to your home screen, if supported.'}</p>{prompt&&!installed&&<Button className="mt-3" onClick={()=>void install()}>Install app</Button>}<p className="text-xs mt-3" role="status">{online?'Online':'Offline — live services unavailable'}</p><p className="text-xs text-muted-foreground mt-2">Only the public offline notice is cached. Project data, payment and delivery responses are never cached by the Studio service worker.</p></section>;
}
