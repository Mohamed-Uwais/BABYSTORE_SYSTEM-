import client from '../api/client';
export default function OrderProgress({order,onChanged,actions=false}){
 return <section className="my-2 rounded-lg border p-3 text-xs"><div className="flex flex-wrap gap-3"><span>Fulfilment: {order.fulfilment_status||'Unknown'}</span><span>Payment: {order.payment_status||'Unknown'}</span><span>Courier settlement: {order.settlement_status||'Not applicable'}</span></div>
 <ol className="my-2 flex flex-wrap gap-2" aria-label="Fulfilment steps">{order.fulfilment_steps?.map((s,i)=><li key={s} aria-current={s===order.fulfilment_status?'step':undefined} className={s===order.fulfilment_status?'font-bold':''}>{i<=(order.fulfilment_steps||[]).indexOf(order.fulfilment_status)?'✓':`${i+1}.`} {s}</li>)}</ol>
 {actions&&order.next_action&&<button className="rounded bg-blue-700 px-3 py-2 text-white" onClick={async e=>{e.currentTarget.disabled=true;try{await client.put('/orders/'+(order.order_id||order.id)+'/fulfilment',{status:order.next_action});onChanged?.()}catch(e){window.alert(e.response?.data?.message||'Update failed')}finally{onChanged?.()}}}>Next: {order.next_action}</button>}
 {actions&&<button className="ml-3 underline" onClick={async()=>{const status=window.prompt('Owner/admin correction: corrected fulfilment status');if(!status)return;const reason=window.prompt('Audit reason (required)');if(!reason)return;try{await client.put('/insights/orders/'+(order.order_id||order.id)+'/status',{status,notes:reason,correction:true});onChanged?.()}catch(e){window.alert(e.response?.data?.message||'Correction failed')}}}>Audited correction</button>}
 {order.fulfilment_timeline?.map(e=><p key={e.id}>{e.status} · {e.created_at} · {e.staff||'Website/system'}{e.correction?' · Correction':''} {e.reason}</p>)}
 </section>;
}
