// Main/unassigned is implicit. Explicit locations can never exceed remaining FIFO units.
async function consume(db,batch,used){
 const [rows]=await db.query('SELECT * FROM batch_locations WHERE batch_id=? ORDER BY location_id FOR UPDATE',[batch.id]);
 const assigned=rows.reduce((n,r)=>n+Number(r.quantity),0);if(assigned>Number(batch.quantity_remaining))throw Error('Location quantities exceed remaining FIFO units');
 let left=Math.max(0,used-(Number(batch.quantity_remaining)-assigned));
 for(const row of rows){const take=Math.min(left,Number(row.quantity));if(take)await db.query('UPDATE batch_locations SET quantity=quantity-? WHERE batch_id=? AND location_id=?',[take,batch.id,row.location_id]);left-=take;}
 if(left)throw Error('Location quantities need reconciliation');
}
module.exports={consume};
