export function parseStockCSV(text){
 if(text.length>200000)throw Error('CSV exceeds 200 KB');text=text.replace(/^\uFEFF/,'');
 const records=[],row=[];let field='',quoted=false;
 for(let i=0;i<=text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else if(quoted||!field)quoted=!quoted;else throw Error('Invalid CSV quote');}else if(!quoted&&(c===','||c==='\n'||c===undefined)){row.push(field.trim());field='';if(c!==','){if(row.some(Boolean))records.push(row.slice());row.length=0;}}else if(c!=='\r'||quoted)field+=c;}
 if(quoted)throw Error('Unclosed CSV quote');const headers=records.shift();if(!headers||new Set(headers).size!==headers.length||!headers.includes('sku')||!headers.includes('counted_stock')||headers.some(h=>!['sku','counted_stock','retail_price','low_stock_threshold','unit_cost'].includes(h)))throw Error('Use sku,counted_stock and optional retail_price,low_stock_threshold,unit_cost headers');
 if(!records.length||records.length>200)throw Error('Provide 1–200 data rows');return records.map(r=>{if(r.length!==headers.length)throw Error('CSV column count differs');return Object.fromEntries(headers.flatMap((h,i)=>h==='sku'?[[h,r[i]]]:r[i]===''?(h==='counted_stock'?[[h,null]]:[]):[[h,Number(r[i])]]));});
}
