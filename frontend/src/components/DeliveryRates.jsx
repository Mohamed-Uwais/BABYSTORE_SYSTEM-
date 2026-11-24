import {useEffect,useState} from 'react';
import client from '../api/client';
export default function DeliveryRates(){
 const [rows,setRows]=useState([]),[zones,setZones]=useState([]),[couriers,setCouriers]=useState([]),[error,setError]=useState('');
 const [v,setV]=useState({zone_id:'',courier_id:'',first_kg:'',additional_kg:'',packaging_grams:'',effective_from:'',effective_to:''});
 const load=()=>client.get('/delivery/kg-rates').then(r=>setRows(r.data.data)).catch(e=>setError(e.response?.data?.message||'Cannot load rates'));
 useEffect(()=>{load();client.get('/delivery/zones').then(r=>setZones(r.data.data));client.get('/couriers').then(r=>setCouriers(r.data.data));},[]);
 return <section className="rounded-xl border p-4 space-y-3"><h2>Kilogram delivery rates</h2><p>New rate versions preserve existing order charges. Latest effective start date and version wins. Packaging must be explicit, including zero.</p>{error&&<p role="alert">{error}</p>}
 <form className="flex flex-wrap gap-3" onSubmit={async e=>{e.preventDefault();try{await client.post('/delivery/kg-rates',v);setError('Rate saved');load()}catch(e){setError(e.response?.data?.message||'Cannot save rate')}}}>
 <label>Zone<select required value={v.zone_id} onChange={e=>setV({...v,zone_id:e.target.value})}><option value="">Choose</option>{zones.map(z=><option key={z.id} value={z.id}>{z.zone_name}</option>)}</select></label>
 <label>Courier<select value={v.courier_id} onChange={e=>setV({...v,courier_id:e.target.value})}><option value="">Store delivery / website</option>{couriers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 {['first_kg','additional_kg','packaging_grams','effective_from','effective_to'].map(key=><label key={key}>{key.replaceAll('_',' ')}<input required={key!=='effective_to'} type={key.startsWith('effective')?'date':'number'} min="0" step={key==='packaging_grams'?'1':'0.01'} value={v[key]} onChange={e=>setV({...v,[key]:e.target.value})}/></label>)}<button>Save rate version</button></form>
 <div className="overflow-auto"><table><thead><tr>{['Version','Zone','Courier','First kg','Extra kg','Packaging g','From','Until'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id}>{[r.id,r.zone_name,r.courier_name||'Store/website',r.first_kg,r.additional_kg,r.packaging_grams,r.effective_from?.slice(0,10),r.effective_to?.slice(0,10)||'Open'].map((x,i)=><td className="p-2" key={i}>{x}</td>)}</tr>)}</tbody></table></div></section>;
}
