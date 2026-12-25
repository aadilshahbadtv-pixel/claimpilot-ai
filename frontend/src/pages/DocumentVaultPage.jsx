import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText, FolderOpen, Search, Trash2, UploadCloud } from 'lucide-react';
import { api } from '../services/api';

const DOC_TYPES = [
  'purchase_invoice',
  'warranty_certificate',
  'extended_warranty_document',
  'product_photograph',
  'defect_photograph',
  'diagnostic_report',
  'service_record',
  'claim_report',
  'manufacturer_correspondence',
  'other',
];

export function DocumentVaultPage() {
  const [docs, setDocs] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [uploadProductId, setUploadProductId] = useState('');
  const [uploadType, setUploadType] = useState('purchase_invoice');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.listDocuments({ search, document_type: typeFilter }),
      api.listProducts(),
    ])
      .then(([d, p]) => {
        setDocs(d);
        setProducts(p);
      })
      .finally(() => setLoading(false));
  }, [search, typeFilter]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await api.uploadDocument(file, { productId: uploadProductId, documentType: uploadType });
    load();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this document permanently from your Vault?')) return;
    await api.deleteDocument(id);
    load();
  };

  return (
    <div className="stack-md fade-in">
      <div>
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>Document Vault</h2>
        <p className="text-muted text-sm">Protected private storage with authenticated downloads only.</p>
      </div>

      {/* Upload row */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <select className="select" style={{ width: 200 }} value={uploadProductId} onChange={(e) => setUploadProductId(e.target.value)}>
          <option value="">No product link</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.product_name}</option>)}
        </select>
        <select className="select" style={{ width: 210 }} value={uploadType} onChange={(e) => setUploadType(e.target.value)}>
          {DOC_TYPES.map((t) => <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>)}
        </select>
        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
          <UploadCloud size={15} /> <span>Upload Document</span>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={handleUpload} />
        </label>
      </div>

      {/* Search / Filter */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="input" style={{ paddingLeft: 36 }} placeholder="Search by filename..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 210 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All document types</option>
          {DOC_TYPES.map((t) => <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="card loading-card"><div className="spinner" /></div>
      ) : docs.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <FolderOpen size={36} color="var(--text-muted)" style={{ margin: '0 auto 10px' }} />
          <p className="text-muted text-sm">No documents found in your vault.</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Product</th><th>Type</th><th>Size</th><th>Actions</th></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td><div className="inline-actions"><FileText size={16} /> <strong>{d.display_name}</strong></div></td>
                  <td>{d.product_name || '—'}</td>
                  <td><span className="badge badge-neutral">{d.document_type.replaceAll('_', ' ')}</span></td>
                  <td>{(d.file_size / 1024).toFixed(1)} KB</td>
                  <td>
                    <div className="inline-actions">
                      <a href={api.getDocumentDownloadUrl(d.id, true)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><Eye size={13} /> Preview</a>
                      <a href={api.getDocumentDownloadUrl(d.id)} className="btn btn-secondary btn-sm"><Download size={13} /></a>
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => handleDelete(d.id)} aria-label="Delete document"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
