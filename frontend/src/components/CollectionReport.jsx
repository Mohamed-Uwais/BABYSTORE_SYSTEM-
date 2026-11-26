import CashDayReport from './CashDayReport';
import {useEffect,useState} from 'react';
import client from '../api/client';
const money=value=>value==null?'Unknown':Number(value).toLocaleString('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date());
export default function CollectionReport(){
 const [from,setFrom]=useState(today),[to,setTo]=useState(today),[data,setData]=useState(null),[error,setError]=useState(''),[selected,setSelected]=useState(null);
 const [loading,setLoading]=useState(false);
 async function load(){setLoading(true);setError('');try{const r=await client.get('/reports/collections',{params:{from,to}});setData(r.data.data);}catch(e){setError(e.response?.data?.message||'Collection report unavailable');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 const columns=[['business_received','Net business receipts'],['merchandise_received','Merchandise cash'],['noncash_settled','Fees/deductions settled'],['delivery_received','Delivery received'],['fifo_cost','FIFO cost'],['gross_profit','Gross profit'],['courier_fees','Courier fees'],['other_deductions','Other deductions'],['expenses','Expenses'],['net_after_recorded_expenses','Net after recorded expenses'],['unapplied_change','Unapplied change'],['retained_delivery','Courier-retained delivery'],['inventory_payments','Supplier/receiving payments'],['refunds','Refund settlement']];
 return <section className="space-y-4">
  <div className="flex flex-wrap items-end gap-3"><label>From<input className="block rounded border p-2 dark:bg-slate-900" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input className="block rounded border p-2 dark:bg-slate-900" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button disabled={loading} onClick={load} className="rounded bg-brand-600 px-4 py-2 text-white">{loading?'Loading…':'Refresh collections'}</button></div>
  {error&&<p role="alert" className="text-red-600">{error}</p>}
  <CashDayReport key={from} businessDate={from}/>
  {data&&<><p className="text-sm">{data.basis}. Refreshed {new Date(data.refreshed_at).toLocaleString('en-LK',{timeZone:'Asia/Colombo'})}.</p>
   <p className="text-sm">Net business receipts include actual incoming money less evidenced refunds, operating payments and supplier payments. Allocating an existing remittance creates no second receipt. Gross profit covers merchandise; net adds business-retained delivery income and deducts actual fees/deductions/expenses. Courier-retained delivery is separate and never becomes business income.</p>
   {data.undated?.length>0&&<details><summary>{data.undated.length} undated historical facts require reconciliation (excluded from dated totals)</summary>{data.undated.map(r=><p key={r.key}>{r.key} · {r.source} · {r.order_number||'Receipt header'}</p>)}</details>}
   {data.limitations.map(text=><p key={text} className="text-sm text-amber-700 dark:text-amber-300">{text}</p>)}
   {data.exceptions.map((e,i)=><p key={i} role="alert" className="text-red-600">{e.order_number}: {e.message}</p>)}
   <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr><th>Date / detail</th>{columns.map(([key,label])=><th className="min-w-28 p-2" key={key}>{label}</th>)}<th>Needs review</th></tr></thead><tbody>{data.days.map(day=><tr key={day.date} className="border-t"><td><button className="underline" onClick={()=>setSelected(day.date)}>{day.date}</button></td>{columns.map(([key])=><td key={key} className="p-2 font-mono">{money(day[key])}</td>)}<td>{day.unknown_cost_entries} unknown costs; {day.reconciliation_entries} unresolved</td></tr>)}</tbody></table></div>
   {!data.days.length&&<p>No recorded activity in this period.</p>}
   <h3 className="font-semibold">Actual receipts and payments by method/account</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Date</th><th>Method</th><th>Account/reference</th><th>Net received</th></tr></thead><tbody>{data.methods.map((r,i)=><tr key={i}><td>{r.date}</td><td>{r.method}</td><td>{r.account}</td><td>{money(r.amount)}</td></tr>)}</tbody></table></div>
   {selected&&<><h3 className="font-semibold">Supporting transactions — {selected}</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source</th><th>Order</th><th>Money received</th><th>Merchandise</th><th>Cost</th><th>Retained delivery</th><th>Pending courier-backed credit</th></tr></thead><tbody>{data.details.filter(r=>r.date===selected).map(r=><tr key={r.key}><td>{r.source}</td><td>{r.order_number||r.description||'—'}</td><td>{money(r.business_received??0)}</td><td>{money(Number(r.merchandise_received||0)+Number(r.noncash_settled||0))}</td><td>{money(r.fifo_cost===undefined?0:r.fifo_cost)}</td><td>{money(r.retained_delivery??0)}</td><td>{money(r.pending_credit_amount||0)}</td></tr>)}</tbody></table></div></>}
  </>}
 </section>;
}
