// New reversals record a separate business date while retaining their original
// audit timestamp. Historical dates are not backfilled or silently rewritten.
module.exports=(reversalAlias,receiptId)=>`COALESCE((SELECT JSON_UNQUOTE(JSON_EXTRACT(rd.evidence,'$.business_date')) FROM inventory_operations rd WHERE rd.operation='courier_remittance_reversal_date' AND JSON_EXTRACT(rd.evidence,'$.remittance_id')=${receiptId} LIMIT 1),DATE_FORMAT(CONVERT_TZ(${reversalAlias}.reversed_at,@@session.time_zone,'+05:30'),'%Y-%m-%d'))`;
