export function WarrantyEditor({value,onChange}) {
 const v=typeof value==='string'?JSON.parse(value):value;
 const set=(key,val)=>onChange({...v,[key]:val});
 return <fieldset className="space-y-2 border rounded p-3"><legend>Warranty</legend>
 <label><input type="checkbox" checked={!!v} onChange={e=>onChange(e.target.checked?{duration_months:12,start_policy:null,serial_required:false}:null)}/> Warranty offered</label>
 {v&&<><label className="block">Duration (months)<input aria-label="Warranty months" type="number" min="1" max="600" value={v.duration_months} onChange={e=>set('duration_months',Number(e.target.value))}/></label>
 {['provider','coverage','exclusions'].map(key=><label className="block" key={key}>{key}<textarea maxLength={2000} value={v[key]||''} onChange={e=>set(key,e.target.value)} className="block w-full border"/></label>)}
 <label className="block">Start policy<select value={v.start_policy||''} onChange={e=>set('start_policy',e.target.value||null)}><option value="">Unresolved — no automatic start date</option><option value="sale">Sale</option><option value="delivery">Delivery</option><option value="collection">Collection</option></select></label>
 <label><input type="checkbox" checked={!!v.serial_required} onChange={e=>set('serial_required',e.target.checked)}/> Serial required for every unit</label></>}
 </fieldset>;
}
export function WarrantyDetails({item}){
 const v=typeof item.warranty_snapshot==='string'?JSON.parse(item.warranty_snapshot):item.warranty_snapshot;
 const serials=typeof item.warranty_serials==='string'?JSON.parse(item.warranty_serials):item.warranty_serials;
 if(!v)return null;
 return <div className="whitespace-pre-wrap break-words text-xs">Warranty: {v.duration_months} months · {v.provider}<br/>Coverage: {v.coverage||'Not specified'}<br/>Exclusions: {v.exclusions||'Not specified'}<br/>Start policy: {v.start_policy||'Unresolved'} · Start: {item.warranty_start_date?.slice(0,10)||'Pending — no date recorded'}{serials?.length>0&&<><br/>Serials: {serials.join(', ')}</>}</div>;
}
