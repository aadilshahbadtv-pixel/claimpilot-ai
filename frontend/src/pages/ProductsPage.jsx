import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Package, Plus, Search, UploadCloud } from 'lucide-react';
import { api } from '../services/api';

const EMPTY_FORM = {
  product_name: '',
  brand: '',
  manufacturer: '',
  model_number: '',
  serial_number: '',
  category: '',
  purchase_date: '',
  purchase_price: '',
  currency: 'INR',
  seller_name: '',
  invoice_number: '',
  warranty_provider: '',
  warranty_duration_months: '',
  extended_warranty_details: '',
  notes: '',
};

export function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('updated_desc');

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      api
        .listProducts({ search, warranty_status: statusFilter, sort })
        .then(setProducts)
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [search, statusFilter, sort]);

  return (
    <div className="stack-md fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>My Products</h2>
          <p className="text-muted text-sm">Digital Product Passports persisted in your account.</p>
        </div>
        <Link to="/products/new" className="btn btn-primary btn-sm">
          <Plus size={15} /> <span>Add product</span>
        </Link>
      </div>

      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search name, brand, model, or invoice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: 170 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All warranties</option>
          <option value="Active">Active</option>
          <option value="Expired">Expired</option>
          <option value="Unknown">Unknown</option>
        </select>
        <select className="select" style={{ width: 185 }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated_desc">Recently updated</option>
          <option value="expiry_asc">Expiring soonest</option>
          <option value="purchase_desc">Newest purchase</option>
          <option value="purchase_asc">Oldest purchase</option>
        </select>
      </div>

      {loading ? (
        <div className="card loading-card"><div className="spinner" /></div>
      ) : products.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <Package size={36} color="var(--text-muted)" style={{ margin: '0 auto 10px' }} />
          <p className="text-muted text-sm">No registered products match your filters.</p>
          <Link to="/products/new" className="btn btn-primary mt-3">Register a product</Link>
        </div>
      ) : (
        <div className="sources-grid">
          {products.map((p) => (
            <Link key={p.id} to={`/products/${p.id}`} className="source-card card-hover" style={{ textDecoration: 'none' }}>
              <div className="source-card-top">
                <span className="badge badge-neutral">{p.category || 'Product'}</span>
                <span className={`badge ${p.warranty_status === 'Active' ? 'badge-success' : p.warranty_status === 'Expired' ? 'badge-error' : 'badge-warning'}`}>
                  {p.warranty_status}
                </span>
              </div>
              <div className="source-title">{p.product_name}</div>
              <div className="text-muted text-sm">
                {[p.brand, p.model_number].filter(Boolean).join(' · ') || 'No model specified'}
              </div>
              <div className="text-sm text-muted">
                {p.warranty_expiry_date ? `Expiry: ${p.warranty_expiry_date}` : 'Expiry unverified'}
                {p.days_remaining != null ? ` (${p.days_remaining}d left)` : ''}
              </div>
              <div className="source-footer">
                <span>{p.document_count} doc(s) · {p.claim_count} claim(s)</span>
                <span style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>Open Passport →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AddProductPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [docId, setDocId] = useState(null);
  const [docName, setDocName] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState(false);

  const handleInvoiceUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtracting(true);
    try {
      const res = await api.extractProductInvoice(file);
      const ex = res.extraction?.extracted_invoice || {};
      setDocId(res.document_id);
      setDocName(res.document_name);
      setForm((prev) => ({
        ...prev,
        product_name: ex.product_name || prev.product_name,
        brand: ex.brand || prev.brand,
        manufacturer: ex.manufacturer || prev.manufacturer,
        model_number: ex.model_number || prev.model_number,
        serial_number: ex.serial_number || prev.serial_number,
        category: ex.product_category || prev.category,
        purchase_date: ex.purchase_date || prev.purchase_date,
        purchase_price: ex.purchase_price != null ? String(ex.purchase_price) : prev.purchase_price,
        currency: ex.currency || 'INR',
        seller_name: ex.seller_name || prev.seller_name,
        invoice_number: ex.invoice_number || prev.invoice_number,
        warranty_provider: ex.warranty_provider || prev.warranty_provider,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setExtracting(false);
    }
  };

  const submit = async (confirmDuplicate = false) => {
    setError(null);
    setSaving(true);
    try {
      const payload = {
        ...form,
        purchase_price: form.purchase_price !== '' ? Number(form.purchase_price) : null,
        warranty_duration_months: form.warranty_duration_months !== '' ? Number(form.warranty_duration_months) : null,
        document_id: docId,
        confirm_duplicate: confirmDuplicate,
      };
      const created = await api.createProduct(payload);
      navigate(`/products/${created.id}`);
    } catch (err) {
      if (err.code === 'DUPLICATE_PRODUCT') {
        setDuplicatePrompt(true);
      }
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-md fade-in">
      <div>
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>Register a Product</h2>
        <p className="text-muted text-sm">Upload an invoice to auto-extract details with Gemini, or fill fields manually.</p>
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="inline-actions">
          <UploadCloud size={22} color="var(--accent-secondary)" />
          <div>
            <strong>{docName || 'Upload invoice to auto-fill'}</strong>
            <div className="text-muted text-sm">Saved securely to your Document Vault and attached automatically.</div>
          </div>
        </div>
        <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
          {extracting ? <><Loader2 size={14} style={{ animation: 'spin 0.9s linear infinite' }} /> Extracting...</> : 'Choose PDF / Image'}
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={handleInvoiceUpload} disabled={extracting} />
        </label>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} className="alert-icon" />
          <div className="alert-content">
            {error}
            {duplicatePrompt && (
              <div className="mt-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => submit(true)}>
                  Add anyway (Confirm not a duplicate)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <form
        className="card stack-md"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <div className="form-grid">
          <label className="field field-full"><span className="field-label">Product name *</span><input className="input" required value={form.product_name} onChange={(e) => setForm((p) => ({ ...p, product_name: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Brand</span><input className="input" value={form.brand} onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Model number</span><input className="input" value={form.model_number} onChange={(e) => setForm((p) => ({ ...p, model_number: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Category</span><input className="input" placeholder="Smartphone, Laptop, Appliance..." value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Serial / IMEI</span><input className="input" value={form.serial_number} onChange={(e) => setForm((p) => ({ ...p, serial_number: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Purchase date</span><input type="date" className="input" value={form.purchase_date} onChange={(e) => setForm((p) => ({ ...p, purchase_date: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Purchase price</span><input type="number" min="0" step="0.01" className="input" value={form.purchase_price} onChange={(e) => setForm((p) => ({ ...p, purchase_price: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Seller name</span><input className="input" value={form.seller_name} onChange={(e) => setForm((p) => ({ ...p, seller_name: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Invoice number</span><input className="input" value={form.invoice_number} onChange={(e) => setForm((p) => ({ ...p, invoice_number: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Warranty duration (months)</span><input type="number" min="1" max="240" className="input" placeholder="Leave blank if unknown" value={form.warranty_duration_months} onChange={(e) => setForm((p) => ({ ...p, warranty_duration_months: e.target.value }))} /></label>
          <label className="field"><span className="field-label">Extended warranty info (optional)</span><input className="input" value={form.extended_warranty_details} onChange={(e) => setForm((p) => ({ ...p, extended_warranty_details: e.target.value }))} /></label>
        </div>
        <div className="actions-bar">
          <Link to="/products" className="btn btn-secondary">Cancel</Link>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Product Passport'}</button>
        </div>
      </form>
    </div>
  );
}
