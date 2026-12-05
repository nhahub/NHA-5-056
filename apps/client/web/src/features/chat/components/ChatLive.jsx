'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {subscribeSessionEvents} from '@/lib/auth/session-events.mjs';
import {chatApi} from '../api/chat-api';
import {isSessionFailure} from '../lib/chat-state.mjs';
import {refreshChat} from '../hooks/useChat';
const LiveContext=createContext('connecting');
export const useChatConnection=()=>useContext(LiveContext);
function delay(ms,signal){return new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};timer=setTimeout(finish,ms);signal.addEventListener('abort',finish,{once:true});if(signal.aborted)finish();});}
/** One authenticated long-poll per visible workspace tab. No polling acts as session activity. */
export function ChatLive({children}){
  const qc=useQueryClient();const [state,setState]=useState('connecting');
  useEffect(()=>{
    let controller=null,ended=false,revision=null;
    const stop=()=>{controller?.abort();controller=null;};
    async function loop(signal){
      while(!signal.aborted&&!ended){
        try{
          const change=await chatApi.changes(revision,signal);
          if(signal.aborted)return;
          const changed=revision!==change.revision;revision=change.revision;setState('connected');
          if(changed)await refreshChat(qc);
        }catch(error){
          if(signal.aborted)return;
          if(isSessionFailure(error)){ended=true;setState('disconnected');return;}
          setState('disconnected');await delay(5000,signal);
        }
      }
    }
    function resume(){if(ended||document.visibilityState!=='visible'||!navigator.onLine){stop();return;}if(controller)return;revision=null;controller=new AbortController();setState('connecting');void loop(controller.signal);}
    const onVisibility=()=>{if(document.visibilityState==='visible')resume();else stop();};
    const onOffline=()=>{stop();setState('disconnected');};
    const unsub=subscribeSessionEvents(event=>{if(event.type==='logout'||event.type==='established'){ended=true;stop();}else if(event.type==='revalidate'){stop();revision=null;ended=true;setState('disconnected');}});
    document.addEventListener('visibilitychange',onVisibility);window.addEventListener('online',resume);window.addEventListener('offline',onOffline);resume();
    return()=>{ended=true;stop();unsub();document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('online',resume);window.removeEventListener('offline',onOffline);};
  },[qc]);
  return <LiveContext.Provider value={state}>{children}</LiveContext.Provider>;
}
