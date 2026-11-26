// Definition choices only; never infer or assign facts to existing products.
const attr=(key,label,options,scope='variant')=>({key,label,options,scope});
export const CATEGORY_TEMPLATES={
 diapers:[attr('size','Size',['NB','S','M','L','XL','XXL','XXXL']),attr('diaper_type','Tape / pant',['Tape','Pant']),attr('pieces_per_pack','Pieces per pack',['10','20','24','30','40','50','60','80','100'])],
 toys:[attr('toy_type','Toy type',['Soft toy','Educational','Building','Vehicle','Outdoor','Puzzle','Pretend play'],'product'),attr('age_group','Age group',['0–6 months','6–12 months','1–2 years','3–5 years','6–8 years','9+ years'],'product')],
 decor:[attr('decor_type','Flowers / décor type',['Bouquets','Hanging flowers','Vases','Bonsai'],'product'),attr('colour','Colour',['White','Pink','Red','Yellow','Green','Blue','Purple','Mixed']),attr('material','Material',['Fabric','Plastic','Ceramic','Glass','Wood','Metal'],'product')],
};
