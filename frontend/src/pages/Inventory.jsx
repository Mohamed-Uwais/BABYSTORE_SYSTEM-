import {ReturnStockControls,ArchivesAndReferences} from '../components/ReleaseControls';
import {WarrantyEditor} from '../components/Warranty';
import StockControls from '../components/StockControls';
import InventoryOpening from '../components/InventoryOpening';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import client from '../api/client';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/PageWrapper';
import BarcodeScanner from '../components/LazyBarcodeScanner';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/Skeleton';
import { filterInventoryGroups } from '../utils/inventorySearch.js';

function money(n) {
  return n==null ? '—' : `Rs. ${Number(n).toFixed(2)}`;
}

function ScanIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  );
}

function MultiImageManager({ productId, images, onChange, maxImages = 5 }) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const toast = useToast();
  const fileRef = useCallback((node) => { if (node) node.value = ''; }, []);

  async function handleUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const allowed = maxImages - images.length;
    if (files.length > allowed) {
      toast.error(`Can only add ${allowed} more image${allowed !== 1 ? 's' : ''} (max ${maxImages})`);
      e.target.value = '';
      return;
    }
    setUploading(true);
    const newImages = [];
    for (let i = 0; i < files.length; i++) {
      setUploadProgress(`Uploading ${i + 1}/${files.length}...`);
      try {
        const fd = new FormData();
        fd.append('image', files[i]);
        if (productId) {
          const res = await client.post(`/products/${productId}/images`, fd);
          newImages.push(res.data.data);
        } else {
          const res = await client.post('/products/upload-image', fd);
          newImages.push({ image_url: res.data.data.image_url, sort_order: images.length + newImages.length, is_primary: images.length === 0 && newImages.length === 0 });
        }
      } catch { toast.error(`Failed to upload image ${i + 1}`); }
    }
    if (newImages.length) onChange([...images, ...newImages]);
    setUploading(false);
    setUploadProgress('');
    e.target.value = '';
  }

  function moveImage(idx, dir) {
    const arr = [...images];
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= arr.length) return;
    [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
    arr.forEach((img, i) => { img.sort_order = i; });
    onChange(arr);
    if (productId) {
      client.put(`/products/${productId}/images/reorder`, { images: arr.map(im => ({ id: im.id, sort_order: im.sort_order })) }).catch(() => {});
    }
  }

  async function setPrimary(idx) {
    const arr = images.map((img, i) => ({ ...img, is_primary: i === idx }));
    onChange(arr);
    if (productId && arr[idx].id) {
      await client.put(`/products/images/${arr[idx].id}/primary`, { product_id: productId }).catch(() => {});
    }
  }

  async function removeImage(idx) {
    const img = images[idx];
    if (productId && img.id) {
      await client.delete(`/products/images/${img.id}`).catch(() => {});
    }
    const arr = images.filter((_, i) => i !== idx);
    if (img.is_primary && arr.length > 0) arr[0].is_primary = true;
    onChange(arr);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Product Images ({images.length}/{maxImages})</p>
        {images.length < maxImages && (
          <label className="cursor-pointer text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">
            {uploading ? uploadProgress : '+ Add Images'}
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        )}
      </div>
      {images.length === 0 ? (
        <label className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-6 transition ${uploading ? 'border-brand-400 text-brand-500' : 'border-slate-300 text-slate-400 hover:border-brand-400 hover:text-brand-500'} dark:border-slate-600`}>
          {uploading ? (
            <span className="text-xs font-medium">{uploadProgress}</span>
          ) : (
            <>
              <svg className="mb-1 h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              <span className="text-xs font-medium">Click to select images (2–5 recommended)</span>
              <span className="mt-0.5 text-[10px]">JPEG, PNG, WebP · select multiple files at once</span>
            </>
          )}
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
      ) : (
        <div className="flex flex-wrap gap-2">
          {images.map((img, idx) => (
            <div key={img.id || img.image_url} className={`group relative h-20 w-20 rounded-xl border-2 overflow-hidden ${img.is_primary ? 'border-brand-500 ring-2 ring-brand-200' : 'border-slate-200 dark:border-slate-700'}`}>
              <img src={img.image_url} alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-black/50 opacity-0 transition group-hover:opacity-100">
                {!img.is_primary && (
                  <button type="button" onClick={() => setPrimary(idx)} className="rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 hover:bg-white">★ Primary</button>
                )}
                <div className="flex gap-1">
                  {idx > 0 && <button type="button" onClick={() => moveImage(idx, -1)} className="rounded bg-white/90 px-1 py-0.5 text-[10px] text-slate-700 hover:bg-white">←</button>}
                  {idx < images.length - 1 && <button type="button" onClick={() => moveImage(idx, 1)} className="rounded bg-white/90 px-1 py-0.5 text-[10px] text-slate-700 hover:bg-white">→</button>}
                </div>
                <button type="button" onClick={() => removeImage(idx)} className="rounded bg-red-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-red-600">✕</button>
              </div>
              {img.is_primary && (
                <span className="absolute bottom-0 inset-x-0 bg-brand-600 text-center text-[8px] font-bold text-white py-0.5">PRIMARY</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const BLANK_VARIANT = {
  sku: '', barcode: '', variant_label: '', cost_price: '', wholesale_price: '',
  retail_price: '', mrp: '', current_stock: '', low_stock_threshold: '', image_url: '',
  discount_type: 'none', discount_value: '', weight_grams: '',
  price_tiers: [],
};

const BLANK_TIER = { min_quantity: '', tier_price: '', label: '' };

function PriceTierEditor({ tiers, onChange }) {
  function updateTier(idx, field, value) {
    onChange(tiers.map((t, i) => (i === idx ? { ...t, [field]: value } : t)));
  }
  function removeTier(idx) { onChange(tiers.filter((_, i) => i !== idx)); }
  function addTier() { onChange([...tiers, { ...BLANK_TIER }]); }

  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-600">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Bulk Pricing</p>
        <button type="button" onClick={addTier} className="text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">+ Add Tier</button>
      </div>
      {tiers.length === 0 && (
        <p className="text-xs text-slate-400 italic">No bulk pricing tiers. Add tiers for multi-pack discounts.</p>
      )}
      {tiers.map((t, idx) => (
        <div key={idx} className="mb-1.5 flex items-center gap-2">
          <input type="number" min="2" placeholder="Qty" value={t.min_quantity} onChange={(e) => updateTier(idx, 'min_quantity', e.target.value)} className={`${ic} w-16 font-mono text-center`} />
          <span className="text-xs text-slate-400">packs =</span>
          <input type="number" min="0" step="0.01" placeholder="Total price" value={t.tier_price} onChange={(e) => updateTier(idx, 'tier_price', e.target.value)} className={`${ic} w-28 font-mono`} />
          <input placeholder="Label (optional)" value={t.label} onChange={(e) => updateTier(idx, 'label', e.target.value)} className={`${ic} min-w-0 flex-1`} />
          <button type="button" onClick={() => removeTier(idx)} className="text-slate-400 hover:text-red-500 text-sm">✕</button>
        </div>
      ))}
    </div>
  );
}

const ic = 'rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm outline-none transition focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export default function Inventory() {
  const toast = useToast();
  const { hasPermission,user } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [adjustFor, setAdjustFor] = useState(null);
  const [historyFor, setHistoryFor] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingVariant, setEditingVariant] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [invSearch, setInvSearch] = useState('');
  const [inventoryFilters,setInventoryFilters]=useState({category:'',brand:'',low:false,visibility:'',sort:'name'});
  const [metricDates,setMetricDates]=useState({from:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()),to:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date())}),[performance,setPerformance]=useState(null);
  const ownerAccess=['owner','admin'].includes(user?.role);
  useEffect(()=>{setPerformance(null);if(ownerAccess)client.get('/inventory/performance',{params:metricDates}).then(r=>setPerformance(r.data.data)).catch(()=>setError('Cannot load dated inventory performance'));},[ownerAccess,metricDates.from,metricDates.to]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const searchTimer = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [detailVariant, setDetailVariant] = useState(null);

  useEffect(() => { loadAll(); const refresh=()=>loadAll();window.addEventListener('inventory-opening-updated',refresh);return()=>window.removeEventListener('inventory-opening-updated',refresh); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [p, c, b] = await Promise.all([
        client.get('/products'),
        client.get('/catalog/categories'),
        client.get('/catalog/brands'),
      ]);
      setProducts(p.data.data);
      setCategories(c.data.data);
      setBrands(b.data.data || []);
    } catch { setError('Unable to load inventory. Please retry.'); } finally { setLoading(false); }
  }

  const grouped = useMemo(() => {
    const map = new Map();
    for (const row of products) {
      if (!map.has(row.id)) {
        map.set(row.id, { id: row.id, name: row.name, category_name: row.category_name, brand_name: row.brand_name,
          category_id: row.category_id, brand_id: row.brand_id, description: row.description,
          is_active: row.is_active, show_on_website: row.show_on_website, tags: row.tags || [], images: row.images || [], variants: [] });
      }
      if (row.variant_id) map.get(row.id).variants.push(row);
    }
    return [...map.values()];
  }, [products]);

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(invSearch), 300);
    return () => clearTimeout(searchTimer.current);
  }, [invSearch]);

  const filteredGrouped = useMemo(() => {
    const matches=filterInventoryGroups(grouped, debouncedSearch).filter(p=>(!inventoryFilters.category||String(p.category_id)===inventoryFilters.category)&&(!inventoryFilters.brand||String(p.brand_id)===inventoryFilters.brand)&&(!inventoryFilters.low||p.variants.some(v=>Number(v.current_stock)<=Number(v.low_stock_threshold||5)))&&(!inventoryFilters.visibility||(inventoryFilters.visibility==='shown'?!!p.show_on_website:!p.show_on_website)));
    const metric=p=>{if(inventoryFilters.sort==='price')return Math.min(...p.variants.map(v=>Number(v.retail_price)));const values=p.variants.map(v=>performance?.rows.find(x=>x.variant_id===v.variant_id));if(inventoryFilters.sort==='margin')return values.some(v=>v?.margin==null)?null:values.reduce((n,v)=>n+v.margin,0);return values.reduce((n,v)=>n+Number(v?.units_sold||0)-Number(v?.returned_units||0),0)};
    return matches.slice().sort((a,b)=>inventoryFilters.sort==='name'?a.name.localeCompare(b.name):metric(a)==null?1:metric(b)==null?-1:inventoryFilters.sort==='price'?metric(a)-metric(b):metric(b)-metric(a));
  }, [grouped, debouncedSearch,inventoryFilters,performance]);

  const flatVariants = useMemo(() => {
    return filteredGrouped.flatMap(p =>
      p.variants.map(v => ({ ...v, product_name: p.name, brand_name: p.brand_name, category_name: p.category_name, product_images: p.images, product_tags: p.tags, product_id: p.id }))
    );
  }, [filteredGrouped]);

  async function handleDeleteProduct(product) {
    try {
      const res = await client.delete(`/products/${product.id}`);
      toast.success(res.data.action === 'deactivated' ? 'Product deactivated (has order history)' : 'Product deleted');
      setConfirmDelete(null);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  }

  async function handleDeleteVariant(variant) {
    try {
      const res = await client.delete(`/products/variants/${variant.variant_id}`);
      toast.success(res.data.action === 'deactivated' ? 'Variant deactivated (has order history)' : 'Variant deleted');
      setConfirmDelete(null);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  }

  return (
    <PageWrapper className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap gap-3"><label>Category<select value={inventoryFilters.category} onChange={e=>setInventoryFilters({...inventoryFilters,category:e.target.value})}><option value="">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Brand<select value={inventoryFilters.brand} onChange={e=>setInventoryFilters({...inventoryFilters,brand:e.target.value})}><option value="">All brands</option>{brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label><input type="checkbox" checked={inventoryFilters.low} onChange={e=>setInventoryFilters({...inventoryFilters,low:e.target.checked})}/>Low pool stock</label><label>Website<select value={inventoryFilters.visibility} onChange={e=>setInventoryFilters({...inventoryFilters,visibility:e.target.value})}><option value="">All visibility</option><option value="shown">Manually shown</option><option value="hidden">Manually hidden</option></select></label><label>Sort<select value={inventoryFilters.sort} onChange={e=>setInventoryFilters({...inventoryFilters,sort:e.target.value})}><option value="name">Name</option><option value="price">Selling price</option>{ownerAccess&&<><option value="sales">Net units in bill period</option><option value="margin">FIFO gross profit in bill period</option></>}</select></label><button onClick={()=>setInventoryFilters({category:'',brand:'',low:false,visibility:'',sort:'name'})}>Clear inventory filters</button></div>
          {ownerAccess&&<div><label>Bill dates from<input type="date" value={metricDates.from} onChange={e=>setMetricDates({...metricDates,from:e.target.value})}/></label><label>To<input type="date" value={metricDates.to} onChange={e=>setMetricDates({...metricDates,to:e.target.value})}/></label><p>{performance?.basis}</p></div>}
          <InventoryOpening/><StockControls/>          <ReturnStockControls/><ArchivesAndReferences/>

          <p className="text-sm text-slate-500">Product stock below is the saleable pool, including reserved units and excluding quarantine. Use Stock controls for physical, reserved and available sellable totals. Counts and adjustments must exclude quarantined goods.</p>
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Inventory</h1>
            <button onClick={() => setShowAddProduct((v) => !v)}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.97]">
              {showAddProduct ? 'Cancel' : '+ Add product'}
            </button>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input
                type="text"
                value={invSearch}
                onChange={e => setInvSearch(e.target.value)}
                placeholder="Search by name, SKU, barcode..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-brand-500"
              />
              {invSearch && (
                <button onClick={() => setInvSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              )}
            </div>
            <div className="flex rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <button onClick={() => setViewMode('grid')} title="Grid view"
                className={`rounded-l-xl px-2.5 py-2.5 transition ${viewMode === 'grid' ? 'bg-brand-50 text-brand-600 dark:bg-brand-900/20 dark:text-brand-400' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}>
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              </button>
              <button onClick={() => setViewMode('table')} title="Table view"
                className={`rounded-r-xl px-2.5 py-2.5 transition ${viewMode === 'table' ? 'bg-brand-50 text-brand-600 dark:bg-brand-900/20 dark:text-brand-400' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}>
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M3 6h18M3 12h18M3 18h18"/></svg>
              </button>
            </div>
            <button onClick={() => setScannerOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
              <ScanIcon className="h-4 w-4" /> Scan
            </button>
          </div>

          {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{error}</div>}

          <AnimatePresence>
            {showAddProduct && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <AddProductForm categories={categories} brands={brands}
                  onCreated={() => { setShowAddProduct(false); loadAll(); toast.success('Product created'); }}
                  onError={setError} onCatalogChange={loadAll} />
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? <TableSkeleton rows={8} /> : filteredGrouped.length === 0 ? (
            debouncedSearch ? (
              <EmptyState icon="🔍" title="No results" description={`Nothing matches "${debouncedSearch}" — try fewer characters`} action={
                <button onClick={() => setInvSearch('')} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Clear search</button>
              } />
            ) : (
              <EmptyState icon="📦" title="No products yet" description="Add your first product to get started" action={
                <button onClick={() => setShowAddProduct(true)} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">+ Add product</button>
              } />
            )
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {flatVariants.map(v => {
                const imgUrl = v.image_url || v.product_images?.[0]?.image_url;
                const threshold = v.low_stock_threshold ?? 5;
                const stockColor = v.current_stock <= 0 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                  : v.current_stock <= threshold ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400';
                return (
                  <motion.div key={v.variant_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    onClick={() => setDetailVariant(v)}
                    className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900">
                    <div className="aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {imgUrl ? (
                        <img src={imgUrl} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300 dark:text-slate-600">
                          <svg className="h-16 w-16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={0.8}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      {v.brand_name && <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">{v.brand_name}</p>}
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white leading-tight">{v.product_name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {v.variant_label} · <span className="font-mono">{v.sku}</span>
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{money(v.retail_price)}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${stockColor}`}>
                          {v.opening_message || (v.current_stock <= 0 ? 'Out of Stock' : `${v.current_stock} left`)}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredGrouped.map((product) => (
                <section key={product.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-slate-900 dark:text-white">{product.name}</h2>
                      {product.tags.map(t => (
                        <span key={t.id || t.tag_id} className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-medium text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">{t.name || t.tag_name}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        {product.category_name}{product.brand_name ? ` · ${product.brand_name}` : ''}
                      </span>
                      <button
                        onClick={async () => {
                          const next = !product.show_on_website;
                          try {
                            await client.patch(`/products/${product.id}/website-visibility`, { show: next });
                            setProducts(prev => prev.map(p => p.id === product.id ? { ...p, show_on_website: next } : p));
                            toast.success(next ? 'Showing on website' : 'Hidden from website');
                          } catch { toast.error('Failed to update'); }
                        }}
                        title={product.show_on_website !== false ? 'Visible on website — click to hide' : 'Hidden from website — click to show'}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${product.show_on_website !== false ? 'border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400' : 'border-slate-300 text-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-500'}`}
                      >
                        {product.show_on_website !== false ? '👁 Website' : '👁‍🗨 Hidden'}
                      </button>
                      <button onClick={() => setEditingProduct(product)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">Edit</button>
                      <button onClick={() => setConfirmDelete({ type: 'product', item: product })} className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">Delete</button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
                          <th className="pb-2 font-medium">Variant</th>
                          <th className="pb-2 font-medium">SKU</th>
                          <th className="pb-2 text-right font-medium">Cost</th>
                          <th className="pb-2 text-right font-medium">Wholesale</th>
                          <th className="pb-2 text-right font-medium">Retail</th>
                          <th className="pb-2 text-right font-medium">Stock</th>
                          <th className="pb-2 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                        {product.variants.map((v) => (
                          <VariantRow key={v.variant_id} v={v}
                            onEdit={() => setEditingVariant({ ...v, product_name: product.name })}
                            onAdjust={() => setAdjustFor(v)}
                            onHistory={() => setHistoryFor(v)}
                            onDelete={() => setConfirmDelete({ type: 'variant', item: v })}
                            onPriceUpdate={loadAll}
                            canEditPrice={hasPermission('settings')}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {detailVariant && <VariantDetailModal v={detailVariant} onClose={() => setDetailVariant(null)}
        onEdit={() => { setDetailVariant(null); setEditingVariant({ ...detailVariant, product_name: detailVariant.product_name }); }}
        onAdjust={() => { setDetailVariant(null); setAdjustFor(detailVariant); }}
        onHistory={() => { setDetailVariant(null); setHistoryFor(detailVariant); }}
        onDelete={() => { setDetailVariant(null); setConfirmDelete({ type: 'variant', item: detailVariant }); }}
      />}
      {adjustFor && <AdjustDrawer variant={adjustFor} onClose={() => setAdjustFor(null)} onDone={() => { setAdjustFor(null); loadAll(); toast.success('Stock adjusted'); }} onError={setError} />}
      {historyFor && <HistoryDrawer variant={historyFor} onClose={() => setHistoryFor(null)} />}
      {editingProduct && <EditProductDrawer product={editingProduct} categories={categories} brands={brands} initialImages={editingProduct.images || []} onClose={() => setEditingProduct(null)} onSaved={() => { setEditingProduct(null); loadAll(); toast.success('Product updated'); }} />}
      {editingVariant && <EditVariantDrawer variant={editingVariant} onClose={() => setEditingVariant(null)} onSaved={() => { setEditingVariant(null); loadAll(); toast.success('Variant updated'); }} />}
      {confirmDelete && <ConfirmDeleteModal item={confirmDelete} onClose={() => setConfirmDelete(null)} onConfirm={() => confirmDelete.type === 'product' ? handleDeleteProduct(confirmDelete.item) : handleDeleteVariant(confirmDelete.item)} />}
      {scannerOpen && (
        <BarcodeScanner
          onScan={(code) => { setScannerOpen(false); setInvSearch(code); }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </PageWrapper>
  );
}

function VariantRow({ v, onEdit, onAdjust, onHistory, onDelete, onPriceUpdate, canEditPrice }) {
  const toast = useToast();
  const [editingPrice, setEditingPrice] = useState(null);
  const [priceValue, setPriceValue] = useState('');
  const threshold = v.low_stock_threshold ?? 5;
  const low = v.current_stock <= threshold;

  async function savePrice(field) {
    try {
      await client.put(`/products/variants/${v.variant_id}`, {
        sku: v.sku, barcode: v.barcode, variant_label: v.variant_label,
        cost_price: field === 'cost_price' ? Number(priceValue) : v.cost_price,
        wholesale_price: field === 'wholesale_price' ? Number(priceValue) : v.wholesale_price,
        retail_price: field === 'retail_price' ? Number(priceValue) : v.retail_price,
        mrp: v.mrp, discount_type: v.discount_type || 'none', discount_value: v.discount_value || 0,
        low_stock_threshold: v.low_stock_threshold,
      });
      setEditingPrice(null);
      onPriceUpdate();
      toast.success('Price updated');
    } catch { toast.error('Failed to update price'); }
  }

  function renderPrice(field, value) {
    if(field==='cost_price' && value===undefined)return '—';
    if (editingPrice === field) {
      return (
        <input autoFocus type="number" value={priceValue}
          onChange={(e) => setPriceValue(e.target.value)}
          onBlur={() => savePrice(field)}
          onKeyDown={(e) => { if (e.key === 'Enter') savePrice(field); if (e.key === 'Escape') setEditingPrice(null); }}
          className="w-20 rounded border border-brand-400 px-1 py-0.5 text-right font-mono text-sm outline-none dark:bg-slate-800 dark:text-white" />
      );
    }
    return (
      <span className={`cursor-pointer font-mono ${canEditPrice ? 'hover:text-brand-600 hover:underline' : ''} ${field === 'retail_price' ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}
        onClick={() => { if (!canEditPrice) return; setEditingPrice(field); setPriceValue(value || 0); }}>
        {money(value)}
      </span>
    );
  }

  return (
    <tr>
      <td className="py-2.5">
        <div className="flex items-center gap-2">
          {v.image_url && <img src={v.image_url} alt="" className="h-7 w-7 rounded-md object-cover" />}
          <span className="text-slate-700 dark:text-slate-300">{v.variant_label}</span>
        </div>
      </td>
      <td className="py-2.5 font-mono text-slate-500 dark:text-slate-400">{v.sku}</td>
      <td className="py-2.5 text-right">{renderPrice('cost_price', v.cost_price)}</td>
      <td className="py-2.5 text-right">{renderPrice('wholesale_price', v.wholesale_price)}</td>
      <td className="py-2.5 text-right">{renderPrice('retail_price', v.retail_price)}</td>
      <td className="py-2.5 text-right">
        {v.current_stock > 0 ? (
          <span className={`font-mono ${low ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>{v.current_stock}</span>
        ) : (
          <span className="text-xs font-medium text-red-500 dark:text-red-400">Out of Stock</span>
        )}
      </td>
      <td className="py-2.5 text-right">
        <div className="flex justify-end gap-1.5">
          <button onClick={onEdit} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">Edit</button>
          <button onClick={onAdjust} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">Adjust</button>
          <button onClick={onHistory} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">History</button>
          <button onClick={onDelete} className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-500 transition hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">×</button>
        </div>
      </td>
    </tr>
  );
}

function EditProductDrawer({ product, categories, brands, onClose, onSaved, initialImages }) {
  const [form, setForm] = useState({
    name: product.name,
    category_id: product.category_id || '',
    brand_id: product.brand_id || '',
    description: product.description || '',
    low_stock_threshold: 5,
  });
  const [allTags, setAllTags] = useState([]);
  const [selectedTagIds, setSelectedTagIds] = useState(product.tags.map(t => t.id || t.tag_id));
  const [productImages, setProductImages] = useState(initialImages || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/tags').then(r => setAllTags(r.data.data || [])).catch(() => {});
    if (!initialImages) {
      client.get(`/products/${product.id}/images`).then(r => setProductImages(r.data.data || [])).catch(() => {});
    }
  }, []);

  async function save() {
    setSaving(true);
    setError('');
    try {
      await client.put(`/products/${product.id}`, {
        name: form.name,
        category_id: Number(form.category_id),
        brand_id: form.brand_id ? Number(form.brand_id) : null,
        description: form.description,
        low_stock_threshold: Number(form.low_stock_threshold) || 5,
        is_active: true,
      });
      await client.put(`/tags/products/${product.id}`, { tag_ids: selectedTagIds });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    } finally { setSaving(false); }
  }

  return (
    <Drawer onClose={onClose} title="Edit Product">
      <div className="space-y-3">
        {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{error}</div>}
        <input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Product name" className={`${ic} w-full`} />
        <select value={form.category_id} onChange={(e) => setForm(f => ({ ...f, category_id: e.target.value }))} className={`${ic} w-full`}>
          <option value="">Category...</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={form.brand_id} onChange={(e) => setForm(f => ({ ...f, brand_id: e.target.value }))} className={`${ic} w-full`}>
          <option value="">Brand (optional)...</option>
          {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Description" rows={3} className={`${ic} w-full`} />
        <input type="number" value={form.low_stock_threshold} onChange={(e) => setForm(f => ({ ...f, low_stock_threshold: e.target.value }))} placeholder="Low stock threshold" className={`${ic} w-full`} />
        {allTags.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Tags</p>
            <div className="flex flex-wrap gap-2">
              {allTags.map(t => (
                <button key={t.id} type="button" onClick={() => setSelectedTagIds(prev => prev.includes(t.id) ? prev.filter(x => x !== t.id) : [...prev, t.id])}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${selectedTagIds.includes(t.id) ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}>{t.name}</button>
              ))}
            </div>
          </div>
        )}
        <MultiImageManager productId={product.id} images={productImages} onChange={setProductImages} />
        <button onClick={save} disabled={saving} className="w-full rounded-xl bg-brand-600 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </Drawer>
  );
}

function EditVariantDrawer({ variant, onClose, onSaved }) {
  const [form, setForm] = useState({
    warranty_terms: variant.warranty_terms || null,
    variant_label: variant.variant_label || '',
    sku: variant.sku || '',
    barcode: variant.barcode || '',
    cost_price: variant.cost_price ?? '',
    wholesale_price: variant.wholesale_price || 0,
    retail_price: variant.retail_price || 0,
    mrp: variant.mrp || '',
    discount_type: variant.discount_type || 'none',
    discount_value: variant.discount_value || '',
    weight_grams: variant.weight_grams || '',
    low_stock_threshold: variant.low_stock_threshold || '',
    image_url: variant.image_url || '',
  });
  const [priceTiers, setPriceTiers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [scanOpen, setScanOpen] = useState(false);

  useEffect(() => {
    client.get(`/products/variants/${variant.variant_id}/price-tiers`)
      .then(r => setPriceTiers(r.data.data || []))
      .catch(() => {});
  }, [variant.variant_id]);

  function upd(key, val) { setForm(f => ({ ...f, [key]: val })); }

  async function uploadImage(file) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await client.post('/products/upload-image', fd);
      upd('image_url', res.data.data.image_url);
    } catch { setError('Image upload failed'); }
    finally { setUploading(false); }
  }

  async function save() {
    setSaving(true);
    setError('');
    try {
      await client.put(`/products/variants/${variant.variant_id}`, {
        ...form,
        cost_price: variant.cost_price===undefined ? undefined : (form.cost_price==='' ? null : Number(form.cost_price)),
        wholesale_price: Number(form.wholesale_price) || 0,
        retail_price: form.retail_price==='' ? null : Number(form.retail_price),
        mrp: form.mrp ? Number(form.mrp) : null,
        discount_value: Number(form.discount_value) || 0,
        low_stock_threshold: form.low_stock_threshold ? Number(form.low_stock_threshold) : null,
        barcode: form.barcode || null,
        image_url: form.image_url || null,
        price_tiers: priceTiers.filter(t => t.min_quantity && t.tier_price).map(t => ({
          min_quantity: Number(t.min_quantity), tier_price: Number(t.tier_price), label: t.label || null,
        })),
      });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    } finally { setSaving(false); }
  }

  return (
    <Drawer onClose={onClose} title="Edit Variant">
      <p className="mb-4 text-sm font-medium text-slate-500 dark:text-slate-400">{variant.product_name}</p>
      <WarrantyEditor value={form.warranty_terms} onChange={value=>upd('warranty_terms',value)}/>
      <div className="space-y-3">
        {error && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{error}</div>}
        <input value={form.variant_label} onChange={(e) => upd('variant_label', e.target.value)} placeholder="Label (e.g. Size M)" className={`${ic} w-full`} />
        <input value={form.sku} onChange={(e) => upd('sku', e.target.value)} placeholder="SKU" className={`${ic} w-full font-mono`} />
        <div className="flex gap-2">
          <input value={form.barcode} onChange={(e) => upd('barcode', e.target.value)} placeholder="Barcode" className={`${ic} min-w-0 flex-1 font-mono`} />
          <button type="button" onClick={() => setScanOpen(true)} className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 px-2 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700"><ScanIcon /></button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input hidden={variant.cost_price===undefined} type="number" value={form.cost_price} onChange={(e) => upd('cost_price', e.target.value)} placeholder="Cost price" className={`${ic} font-mono`} />
          <input type="number" value={form.wholesale_price} onChange={(e) => upd('wholesale_price', e.target.value)} placeholder="Wholesale" className={`${ic} font-mono`} />
          <input type="number" value={form.retail_price} onChange={(e) => upd('retail_price', e.target.value)} placeholder="Retail price" className={`${ic} font-mono`} />
          <input type="number" value={form.mrp} onChange={(e) => upd('mrp', e.target.value)} placeholder="MRP" className={`${ic} font-mono`} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={form.discount_type} onChange={(e) => upd('discount_type', e.target.value)} className={ic}>
            <option value="none">No discount</option>
            <option value="percent">% discount</option>
            <option value="amount">Fixed discount</option>
          </select>
          {form.discount_type !== 'none' && (
            <input type="number" value={form.discount_value} onChange={(e) => upd('discount_value', e.target.value)} placeholder="Discount value" className={`${ic} font-mono`} />
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={form.weight_grams} onChange={(e) => upd('weight_grams', e.target.value)} placeholder="Weight (grams)" className={ic} />
          <input type="number" value={form.low_stock_threshold} onChange={(e) => upd('low_stock_threshold', e.target.value)} placeholder="Low-stock threshold" className={ic} />
        </div>
        <div className="flex items-center gap-3">
          {form.image_url && <img src={form.image_url} alt="" className="h-12 w-12 rounded-lg border border-slate-200 object-cover dark:border-slate-700" />}
          <label className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400">
            {uploading ? 'Uploading...' : form.image_url ? 'Change Image' : 'Upload Image'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadImage(e.target.files[0])} />
          </label>
        </div>
        <PriceTierEditor tiers={priceTiers} onChange={setPriceTiers} />
        <button onClick={save} disabled={saving} className="w-full rounded-xl bg-brand-600 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
      {scanOpen && <BarcodeScanner title="Scan barcode" hint="Scanned value fills the barcode field." onDetected={(code) => { upd('barcode', String(code).trim()); setScanOpen(false); }} onClose={() => setScanOpen(false)} />}
    </Drawer>
  );
}

function ConfirmDeleteModal({ item, onClose, onConfirm }) {
  const label = item.type === 'product' ? item.item.name : `${item.item.variant_label} (${item.item.sku})`;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 dark:bg-black/60" onClick={onClose} />
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="relative mx-4 w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Delete {item.type}?</h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          This will remove <strong>{label}</strong> permanently. If it has order history, it will be deactivated instead (hidden from billing/website but order history preserved).
        </p>
        <div className="mt-5 flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-slate-200 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400">Cancel</button>
          <button onClick={onConfirm} className="flex-1 rounded-xl bg-red-600 py-2 text-sm font-medium text-white transition hover:bg-red-700">Delete</button>
        </div>
      </motion.div>
    </div>
  );
}

function AddProductForm({ categories, brands, onCreated, onError, onCatalogChange }) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [description, setDescription] = useState('');
  const [lowThreshold, setLowThreshold] = useState(5);
  const [variants, setVariants] = useState([{ ...BLANK_VARIANT }]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [scanForIdx, setScanForIdx] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [productImages, setProductImages] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [selectedTagIds, setSelectedTagIds] = useState([]);

  useEffect(() => {
    client.get('/tags').then(r => setAllTags(r.data.data || [])).catch(() => {});
  }, []);

  function toggleTag(id) {
    setSelectedTagIds(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
  }

  function updateVariant(idx, field, value) {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  }

  const handleBarcodeScanned = useCallback((code) => {
    setScanForIdx((idx) => {
      if (idx !== null) {
        const value = String(code).trim();
        setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, barcode: value } : v)));
      }
      return null;
    });
  }, []);

  async function uploadImage(idx, file) {
    if (!file) return;
    setUploadingIdx(idx);
    onError('');
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await client.post('/products/upload-image', form);
      updateVariant(idx, 'image_url', res.data.data.image_url);
    } catch (err) {
      onError(err.response?.data?.message ?? 'Image upload failed');
    } finally { setUploadingIdx(null); }
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    try {
      const res = await client.post('/catalog/categories', { name: newCategory.trim() });
      setNewCategory('');
      await onCatalogChange();
      setCategoryId(String(res.data.data.id));
    } catch (err) { onError(err.response?.data?.message ?? 'Could not add category'); }
  }

  async function addBrand() {
    if (!newBrand.trim()) return;
    try {
      const res = await client.post('/catalog/brands', { name: newBrand.trim() });
      setNewBrand('');
      await onCatalogChange();
      setBrandId(String(res.data.data.id));
    } catch (err) { onError(err.response?.data?.message ?? 'Could not add brand'); }
  }

  async function submit(e) {
    e.preventDefault();
    onError('');
    if (!variants.every((v) => v.sku)) return onError('Every variant needs a unique SKU and retail price');
    setSubmitting(true);
    try {
      const res = await client.post('/products/full', {
        category_id: categoryId ? Number(categoryId) : null, brand_id: brandId ? Number(brandId) : null, name, description,
        low_stock_threshold: Number(lowThreshold) || 5, tag_ids: selectedTagIds,
        variants: variants.map((v) => ({
          sku: v.sku, barcode: v.barcode || null, variant_label: v.variant_label, image_url: v.image_url || null,
          cost_price: v.cost_price==='' ? null : Number(v.cost_price), wholesale_price: Number(v.wholesale_price) || 0,
          retail_price: v.retail_price==='' ? null : Number(v.retail_price), mrp: v.mrp ? Number(v.mrp) : null,
          current_stock: Number(v.current_stock) || 0, low_stock_threshold: v.low_stock_threshold ? Number(v.low_stock_threshold) : null,
          price_tiers: (v.price_tiers || []).filter(t => t.min_quantity && t.tier_price).map(t => ({
            min_quantity: Number(t.min_quantity), tier_price: Number(t.tier_price), label: t.label || null,
          })),
        })),
      });
      if (productImages.length > 0 && res.data.id) {
        const pid = res.data.id;
        for (let i = 0; i < productImages.length; i++) {
          const img = productImages[i];
          await client.post(`/products/${pid}/images/url`, {
            image_url: img.image_url, sort_order: i, is_primary: i === 0,
          }).catch(() => {});
        }
      }
      onCreated();
    } catch (err) { onError(err.response?.data?.message ?? 'Could not create product'); }
    finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input placeholder="Product name (defaults to SKU)" value={name} onChange={(e) => setName(e.target.value)} className={ic} />
        <input placeholder="Low-stock threshold (default 5)" type="number" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} className={ic} />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={ic}>
          <option value="">Category...</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className={ic}>
          <option value="">Brand (optional)...</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <div className="flex gap-2">
          <input placeholder="Quick-add category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={`${ic} min-w-0 flex-1`} />
          <button type="button" onClick={addCategory} className="rounded-xl border border-slate-200 px-2.5 text-sm text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">+</button>
        </div>
        <div className="flex gap-2">
          <input placeholder="Quick-add brand" value={newBrand} onChange={(e) => setNewBrand(e.target.value)} className={`${ic} min-w-0 flex-1`} />
          <button type="button" onClick={addBrand} className="rounded-xl border border-slate-200 px-2.5 text-sm text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">+</button>
        </div>
      </div>
      <textarea placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} className={`${ic} w-full`} rows={2} />

      {allTags.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Tags</p>
          <div className="flex flex-wrap gap-2">
            {allTags.map(t => (
              <button key={t.id} type="button" onClick={() => toggleTag(t.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedTagIds.includes(t.id)
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}>{t.name}</button>
            ))}
          </div>
        </div>
      )}

      <MultiImageManager productId={null} images={productImages} onChange={setProductImages} />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Variants</h3>
          <button type="button" onClick={() => setVariants((p) => [...p, { ...BLANK_VARIANT }])} className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">+ Add variant</button>
        </div>
        {variants.map((v, idx) => (
          <div key={idx} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Variant {idx + 1}</span>
              {variants.length > 1 && <button type="button" onClick={() => setVariants((p) => p.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-red-500">✕</button>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Label (e.g. Size M)" value={v.variant_label} onChange={(e) => updateVariant(idx, 'variant_label', e.target.value)} className={ic} />
              <input placeholder="SKU" value={v.sku} onChange={(e) => updateVariant(idx, 'sku', e.target.value)} className={`${ic} font-mono`} />
              <div className="flex gap-1">
                <input placeholder="Barcode" value={v.barcode} onChange={(e) => updateVariant(idx, 'barcode', e.target.value)} className={`${ic} min-w-0 flex-1 font-mono`} />
                <button type="button" onClick={() => setScanForIdx(idx)} title="Scan barcode with camera"
                  className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 px-2 text-slate-500 transition hover:bg-slate-50 hover:text-brand-600 dark:border-slate-700 dark:hover:bg-slate-800"><ScanIcon /></button>
              </div>
              <input placeholder="Cost price" type="number" value={v.cost_price} onChange={(e) => updateVariant(idx, 'cost_price', e.target.value)} className={`${ic} font-mono`} />
              <input placeholder="Wholesale" type="number" value={v.wholesale_price} onChange={(e) => updateVariant(idx, 'wholesale_price', e.target.value)} className={`${ic} font-mono`} />
              <input placeholder="Retail price" type="number" value={v.retail_price} onChange={(e) => updateVariant(idx, 'retail_price', e.target.value)} className={`${ic} font-mono`} />
              <input placeholder="MRP" type="number" value={v.mrp} onChange={(e) => updateVariant(idx, 'mrp', e.target.value)} className={`${ic} font-mono`} />
              <input placeholder="Opening stock" type="number" value={v.current_stock} onChange={(e) => updateVariant(idx, 'current_stock', e.target.value)} className={ic} />
              <input placeholder="Low-stock override" type="number" value={v.low_stock_threshold} onChange={(e) => updateVariant(idx, 'low_stock_threshold', e.target.value)} className={ic} />
            </div>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">
                {uploadingIdx === idx ? 'Uploading...' : v.image_url ? 'Change image' : 'Upload image'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadImage(idx, e.target.files[0])} />
              </label>
              {v.image_url && <img src={v.image_url} alt="" className="h-9 w-9 rounded-lg border border-slate-200 object-cover dark:border-slate-700" />}
            </div>
            <PriceTierEditor tiers={v.price_tiers || []} onChange={(tiers) => updateVariant(idx, 'price_tiers', tiers)} />
          </div>
        ))}
      </div>

      <button type="submit" disabled={submitting}
        className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-500/20 transition hover:shadow-lg active:scale-[0.98] disabled:opacity-50">
        {submitting ? 'Saving...' : 'Create product'}
      </button>

      {scanForIdx !== null && <BarcodeScanner title={`Scan barcode — Variant ${scanForIdx + 1}`} hint="The scanned value fills the barcode field." onDetected={handleBarcodeScanned} onClose={() => setScanForIdx(null)} />}
    </form>
  );
}

function AdjustDrawer({ variant, onClose, onDone, onError }) {
  const { user } = useAuth();
  const [evidence, setEvidence] = useState(null);
  const [receiptRows, setReceiptRows] = useState([{quantity:'',unit_cost:'',received_date:''}]);
  useEffect(()=>{client.get(`/inventory/batches/${variant.variant_id}`).then(r=>setEvidence(r.data.data)).catch(e=>onError(e.response?.data?.message || 'Could not load batch evidence'));},[variant.variant_id]);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [submissionKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);

  async function submit(sign) {
    const magnitude = Math.abs(Number(delta));
    if (!magnitude) return;
    setSubmitting(true);
    onError('');
    try {
      await client.post('/inventory/adjust', { variant_id: variant.variant_id, change_qty: sign * magnitude, reason, unit_cost: sign > 0 ? unitCost : null, submission_key: submissionKey });
      onDone();
    } catch (err) { onError(err.response?.data?.message ?? 'Adjustment failed'); setSubmitting(false); }
  }

  return (
    <Drawer onClose={onClose} title="Adjust stock">
      <p className="mb-3 text-sm">Adjust the saleable pool only, including reserved units and excluding quarantine. Use quarantine disposition controls for damaged goods.</p>
      <p className="mb-1 text-sm font-medium text-slate-900 dark:text-white">{variant.name}</p>
      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{variant.variant_label} · <span className="font-mono">{variant.sku}</span> · current <span className="font-mono font-medium">{variant.current_stock}</span></p>
      {evidence && <p className="mb-3 text-sm">Documented batch stock: {evidence.documented_stock}. Undocumented stock: {evidence.undocumented_stock}.</p>}
      {evidence?.undocumented_stock>0 && ['owner','admin'].includes(user?.role) && <details className="mb-4 rounded border p-3">
        <summary>Reconcile original receipt evidence</summary>
        <p className="my-2 text-xs">Only enter quantities, actual costs and receipt dates supported by original records. This documents remaining stock without changing physical quantities or historical sale profits. Unsupported quantities remain blocked from sale.</p>
        {receiptRows.map((row,index)=><div key={index} className="mb-2 grid grid-cols-3 gap-2">
          {[['quantity','number','Quantity'],['unit_cost','number','Actual unit cost'],['received_date','date','Original receipt date']].map(([key,type,label])=><label key={key} className="text-xs">{label}<input aria-label={`${label} batch ${index+1}`} type={type} min={type==='number'?'0':undefined} step={key==='unit_cost'?'0.01':undefined} value={row[key]} onChange={e=>setReceiptRows(rows=>rows.map((r,i)=>i===index?{...r,[key]:e.target.value}:r))} className="block w-full rounded border p-2 dark:bg-slate-800" /></label>)}
        </div>)}
        <button type="button" onClick={()=>setReceiptRows(rows=>[...rows,{quantity:'',unit_cost:'',received_date:''}])} className="mr-3 text-sm underline">Add evidence row</button>
        <button type="button" disabled={submitting} className="text-sm underline" onClick={async()=>{
          setSubmitting(true);onError('');
          try{await client.post('/inventory/reconcile',{variant_id:variant.variant_id,reason,submission_key:submissionKey,batches:receiptRows.map(r=>({...r,quantity:Number(r.quantity)}))});onDone();}
          catch(e){onError(e.response?.data?.message || 'Reconciliation failed');setSubmitting(false);}
        }}>Record evidenced batches</button>
        <p className="mt-2 text-xs">Enter the supporting reference in the reason field below before recording.</p>
      </details>}
      <label className="mb-3 block text-sm">Reason / supporting reference
        <textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="block w-full rounded border p-2 dark:bg-slate-800" />
      </label>
      <label className="mb-3 block text-sm">Actual unit cost (required when adding stock)
        <input type="number" min="0" step="0.01" value={unitCost} onChange={e=>setUnitCost(e.target.value)} className="block w-full rounded border p-2 dark:bg-slate-800" />
      </label>
      <p className="mb-3 text-xs text-slate-500">Removals consume the oldest receipt batches. Supplier receipts belong in Purchasing. Existing sales and their costs remain unchanged.</p>
      <input type="number" min="1" autoFocus placeholder="Quantity" value={delta} onChange={(e) => setDelta(e.target.value)}
        className="mb-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
      <div className="flex gap-3">
        <button disabled={submitting} onClick={() => submit(1)}
          className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50">+ Add stock</button>
        <button disabled={submitting} onClick={() => submit(-1)}
          className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 active:scale-[0.98] disabled:opacity-50">− Remove stock</button>
      </div>
    </Drawer>
  );
}

function HistoryDrawer({ variant, onClose }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { client.get(`/inventory/movements/${variant.variant_id}`).then((res) => setRows(res.data.data || [])).catch(() => setRows([])); }, [variant.variant_id]);

  return (
    <Drawer onClose={onClose} title="Stock history">
      <p className="mb-1 text-sm font-medium text-slate-900 dark:text-white">{variant.name}</p>
      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{variant.variant_label} · <span className="font-mono">{variant.sku}</span></p>
      {rows === null ? <p className="text-sm text-slate-400">Loading...</p> : rows.length === 0 ? (
        <EmptyState icon="📊" title="No movements" description="Stock changes will appear here" />
      ) : (
        <div className="space-y-2">
          {rows.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              <div>
                <span className={`font-mono font-medium ${m.change_qty >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {m.change_qty >= 0 ? '+' : ''}{m.change_qty}
                </span>
                <span className="ml-2 text-slate-500 dark:text-slate-400">{m.adjustment_reason || m.reason.replace(/_/g, ' ')}</span>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div>{new Date(m.created_at).toLocaleString()}</div>
                {m.created_by_name && <div>{m.created_by_name}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}

function VariantDetailModal({ v, onClose, onEdit, onAdjust, onHistory, onDelete }) {
  const [movements, setMovements] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    client.get(`/inventory/movements/${v.variant_id}`).then(r => setMovements(r.data.data?.slice(0, 10) || [])).catch(() => setMovements([]));
    client.get(`/products/variants/${v.variant_id}/price-tiers`).then(r => setTiers(r.data.data || [])).catch(() => {});
  }, [v.variant_id]);

  const images = [];
  if (v.image_url) images.push(v.image_url);
  if (v.product_images) {
    for (const img of v.product_images) {
      if (img.image_url && !images.includes(img.image_url)) images.push(img.image_url);
    }
  }

  const cost = v.cost_price==null ? null : Number(v.cost_price);
  const retail = Number(v.retail_price || 0);
  const margin = retail > 0 ? ((retail - cost) / retail * 100).toFixed(1) : 0;
  const threshold = v.low_stock_threshold ?? 5;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 dark:bg-black/70" onClick={onClose} />
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="relative mx-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
        <button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full bg-white/80 p-1.5 text-slate-400 backdrop-blur transition hover:bg-white hover:text-slate-600 dark:bg-slate-800/80 dark:hover:bg-slate-800">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <div className="flex-1 overflow-y-auto">
          <div className="md:flex">
            {/* Image gallery */}
            <div className="md:w-1/2">
              <div className="aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {images.length > 0 ? (
                  <img src={images[activeImg] || images[0]} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300 dark:text-slate-600">
                    <svg className="h-24 w-24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={0.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  </div>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-1.5 p-2">
                  {images.map((url, i) => (
                    <button key={i} onClick={() => setActiveImg(i)}
                      className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${i === activeImg ? 'border-brand-500' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="flex-1 p-5">
              {v.brand_name && <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{v.brand_name}</p>}
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{v.product_name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{v.variant_label}</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Cost</p>
                  <p className="font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">{money(cost)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Wholesale</p>
                  <p className="font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">{money(v.wholesale_price)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Retail</p>
                  <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{money(retail)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Margin</p>
                  <p className={`font-mono text-sm font-semibold ${Number(margin) > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>{cost==null ? '—' : `${margin}%`}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Stock</p>
                  <p className={`font-mono text-lg font-bold ${v.current_stock <= 0 ? 'text-red-500' : v.current_stock <= threshold ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{v.current_stock}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">SKU</p>
                  <p className="font-mono text-sm text-slate-700 dark:text-slate-300">{v.sku}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Barcode</p>
                  <p className="font-mono text-sm text-slate-700 dark:text-slate-300">{v.barcode || '—'}</p>
                </div>
              </div>

              {v.mrp && (
                <p className="mt-2 text-xs text-slate-400">MRP: {money(v.mrp)} · Threshold: {threshold} · Weight: {v.weight_grams || 0}g</p>
              )}

              {tiers.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Bulk Pricing</p>
                  <div className="space-y-1">
                    {tiers.map((t, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-800/50">
                        <span className="text-slate-600 dark:text-slate-400">{t.min_quantity}+ packs {t.label ? `(${t.label})` : ''}</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">{money(t.tier_price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {movements !== null && movements.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Recent Movements</p>
                  <div className="space-y-1">
                    {movements.map(m => (
                      <div key={m.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-800/50">
                        <div>
                          <span className={`font-mono font-medium ${m.change_qty >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                            {m.change_qty >= 0 ? '+' : ''}{m.change_qty}
                          </span>
                          <span className="ml-1.5 text-slate-500">{m.reason.replace(/_/g, ' ')}</span>
                        </div>
                        <span className="text-slate-400">{new Date(m.created_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
          <button onClick={onEdit} className="flex-1 rounded-xl bg-brand-600 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700">Edit</button>
          <button onClick={onAdjust} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Adjust Stock</button>
          <button onClick={onHistory} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">History</button>
          <button onClick={onDelete} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">Delete</button>
        </div>
      </motion.div>
    </div>
  );
}

function Drawer({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/40 dark:bg-black/60" onClick={onClose} />
      <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 400, damping: 35 }}
        className="relative flex w-full max-w-sm flex-col bg-white shadow-xl dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </motion.div>
    </div>
  );
}
