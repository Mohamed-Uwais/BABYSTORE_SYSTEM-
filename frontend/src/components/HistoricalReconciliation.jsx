import {useEffect,useState} from 'react';
import client from '../api/client';
import {useAuth} from '../context/AuthContext';
export default function HistoricalReconciliation(){
 const {user}=useAuth(),[state,setState]=useState(null),[holds,setHolds]=useState([]);
 useEffect(()=>{if(!user)return;let active=true;const load=()=>client.get('/reconciliation/status').then(r=>{if(active)setState(r.data.data)}).catch(()=>{if(active)setState({unavailable:true})});load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer)}},[user]);
 if(!user||!state||!state.active_holds&&!state.unavailable)return null;
 return <aside role="alert" className="border-b border-amber-400 bg-amber-100 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
 {state.unavailable?'Financial reconciliation status unavailable. Server checks still enforce holds.':<><strong>{state.active_holds} unresolved historical financial holds.</strong> Related bills and accounts remain readable; their financial actions are blocked. Aggregate financial reports are unavailable; Collections contains qualified, incomplete receipt facts.</>}
 {state.active_holds>0&&user.role==='owner'&&<details onToggle={e=>{if(e.currentTarget.open)client.get('/reconciliation').then(r=>setHolds(r.data.data)).catch(()=>setHolds([]))}}><summary className="mt-1 cursor-pointer underline">Held original bills</summary>{holds.map(h=><p key={h.id}>{h.order_number} · {h.state} · {h.reason}</p>)}</details>}
 </aside>;
}
