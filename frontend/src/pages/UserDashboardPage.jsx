import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock, FilePlus2, Package, Plus, ShieldCheck, Sparkles, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';

function formatStatus(st) {
  return String(st || '').replaceAll('_', ' ');
}

export function UserDashboardPage() {
  useDocumentMeta({ title: 'Overview', noindex: true });
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .getDashboardSummary()
      .then((res) => { if (alive) setData(res); })
      .catch((err) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) {
    return (
      <div className="stack-md">
        <div className="stats-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" style={{ height: 84 }} />
          ))}
        </div>
        <div className="workspace-grid">
          <div className="skeleton" style={{ height: 180 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="alert alert-error" role="alert"><AlertTriangle size={18} className="alert-icon" /><div>{error}</div></div>;
  }

  const c = data?.counts || {};
  const maxCat = Math.max(1, ...(data?.category_distribution || []).map((x) => x.count));
  const maxSt = Math.max(1, ...(data?.claim_status_distribution || []).map((x) => x.count));
  const hasAnyData = (c.total_products ?? 0) > 0 || (c.open_claims ?? 0) > 0 || (data?.recent_claims?.length ?? 0) > 0;

  return (
    <div className="stack-md fade-in">
      {/* Row 1: Compact Heading + Primary Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h2 style={{ fontSize: 'var(--text-page)', fontWeight: 700, letterSpacing: 'var(--tracking-snug)' }}>
          {user?.full_name ? `Welcome, ${user.full_name.split(' ')[0]}` : 'Overview'}
        </h2>
        <div className="inline-actions">
          <Link to="/products/new" className="btn btn-secondary btn-sm"><Plus size={15} /> Add Product</Link>
          <Link to="/claims/new" className="btn btn-primary btn-sm"><FilePlus2 size={15} /> New Claim</Link>
        </div>
      </div>

      {/* Row 2: Compact aligned summary KPIs */}
      <div className="stats-grid">
        <Link to="/products" className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Registered Products</span>
            <Package size={15} color="var(--text-muted)" aria-hidden="true" />
          </div>
          <span className="stat-value">{c.total_products ?? 0}</span>
        </Link>
        <Link to="/products" className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Active Warranties</span>
            <ShieldCheck size={15} color="var(--success)" aria-hidden="true" />
          </div>
          <span className="stat-value" style={{ color: 'var(--success)' }}>{c.active_warranties ?? 0}</span>
        </Link>
        <Link to="/reminders" className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Expiring Soon</span>
            <Clock size={15} color="var(--warning)" aria-hidden="true" />
          </div>
          <span className="stat-value" style={{ color: 'var(--warning)' }}>{c.expiring_soon ?? 0}</span>
        </Link>
        <Link to="/claims" className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="stat-label">Open Claims</span>
            <ClipboardList size={15} color="var(--text-muted)" aria-hidden="true" />
          </div>
          <span className="stat-value">{c.open_claims ?? 0}</span>
        </Link>
      </div>

      {!hasAnyData ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-5) var(--space-3)' }}>
          <Package size={28} color="var(--text-muted)" style={{ margin: '0 auto 8px' }} aria-hidden="true" />
          <h3 className="card-title">Register your first product</h3>
          <p className="text-muted text-sm mt-2">Upload an invoice once to track warranties and launch claims anytime.</p>
          <div className="inline-actions mt-3" style={{ justifyContent: 'center' }}>
            <Link to="/products/new" className="btn btn-primary btn-sm">Add Product</Link>
            <Link to="/claims/new" className="btn btn-secondary btn-sm">Start a Claim</Link>
          </div>
        </div>
      ) : (
        <>
          {/* Row 3: Expirations & Pending Actions */}
          <div className="workspace-grid">
            <section className="card stack-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="card-title">Upcoming Expirations</h3>
                <Link to="/reminders" className="text-sm" style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>View all</Link>
              </div>
              {data?.expiring_products?.length > 0 ? (
                data.expiring_products.map((p) => (
                  <Link key={p.id} to={`/products/${p.id}`} className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <strong className="text-sm">{p.product_name}</strong>
                      <div className="text-muted" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>{p.warranty_expiry_date}</div>
                    </div>
                    <span className={`badge ${p.days_remaining <= 7 ? 'badge-error' : 'badge-warning'}`} style={{ fontVariantNumeric: 'tabular-nums' }}>{p.days_remaining}d</span>
                  </Link>
                ))
              ) : (
                <p className="text-muted text-sm">No upcoming expirations in the next 90 days.</p>
              )}
            </section>

            <section className="card stack-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="card-title">Recent Claims</h3>
                <Link to="/claims" className="text-sm" style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>View all</Link>
              </div>
              {data?.recent_claims?.length > 0 ? (
                data.recent_claims.map((cl) => (
                  <Link key={cl.id} to={`/claims/${cl.id}`} className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="font-mono text-sm" style={{ fontWeight: 600 }}>{cl.claim_reference}</div>
                      <div className="text-muted" style={{ fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cl.issue_description || 'Draft'}</div>
                    </div>
                    <span className="badge badge-neutral">{formatStatus(cl.claim_status)}</span>
                  </Link>
                ))
              ) : (
                <p className="text-muted text-sm">No claims started yet.</p>
              )}
            </section>
          </div>

          {/* Row 4: Action Required (rendered only when items exist) */}
          {data?.recommendations?.length > 0 && (
            <section className="card stack-sm">
              <div className="inline-actions"><Sparkles size={16} color="var(--accent-secondary)" /><h3 className="card-title">Pending Actions</h3></div>
              <div className="workspace-grid" style={{ gap: 10 }}>
                {data.recommendations.map((rec, i) => (
                  <Link key={i} to={rec.target} className="card-subtle card-hover" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                    <div style={{ minWidth: 0 }}>
                      <strong className="text-sm">{rec.title}</strong>
                      <div className="text-muted" style={{ fontSize: '0.8rem' }}>{rec.detail}</div>
                    </div>
                    <ArrowRight size={15} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Optional compact distributions */}
          {(data?.category_distribution?.length > 0 || data?.claim_status_distribution?.length > 0) && (
            <div className="workspace-grid">
              {data.category_distribution.length > 0 && (
                <section className="card stack-sm">
                  <h3 className="card-title">Categories</h3>
                  {data.category_distribution.map((row) => (
                    <div key={row.name} className="bar-row">
                      <div className="bar-meta"><span>{row.name}</span><strong style={{ fontVariantNumeric: 'tabular-nums' }}>{row.count}</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.round((row.count / maxCat) * 100)}%` }} /></div>
                    </div>
                  ))}
                </section>
              )}
              {data.claim_status_distribution.length > 0 && (
                <section className="card stack-sm">
                  <h3 className="card-title">Claim Status</h3>
                  {data.claim_status_distribution.map((row) => (
                    <div key={row.name} className="bar-row">
                      <div className="bar-meta"><span>{formatStatus(row.name)}</span><strong style={{ fontVariantNumeric: 'tabular-nums' }}>{row.count}</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.round((row.count / maxSt) * 100)}%`, background: 'var(--chart-4)' }} /></div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
