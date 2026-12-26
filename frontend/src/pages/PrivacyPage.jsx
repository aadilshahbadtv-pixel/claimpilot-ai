import { AlertTriangle, Database, FileText, Lock, Server, ShieldAlert } from 'lucide-react';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPage() {
  useDocumentMeta({
    title: 'Privacy Policy & Terms',
    description: 'How ClaimPilot AI stores information, protects accounts, handles external AI processing, and manages data retention.',
  });

  return (
    <section className="lp-section">
      <div className="lp-inner stack-lg" style={{ maxWidth: 920 }}>
        <header>
          <div className="lp-eyebrow">Privacy Policy</div>
          <h1 className="lp-h1" style={{ fontSize: 'var(--text-section)', marginBottom: 12 }}>
            Privacy, Storage &amp; Terms
          </h1>
          <p className="lp-lead">
            A clear explanation of what information ClaimPilot AI stores, why it is stored, how third-party AI and
            search services are used, and the controls currently available to you.
          </p>
        </header>

        {/* Detailed Storage & Retention section accurately reflecting actual backend behaviour */}
        <article className="card stack-md" style={{ padding: 'clamp(1.5rem, 3vw, 2.25rem)' }}>
          <div className="inline-actions" style={{ gap: 10 }}>
            <Database size={20} color="var(--text)" aria-hidden="true" />
            <h2 style={{ fontSize: 'var(--text-h3)', fontWeight: 700 }}>Storage and Retention</h2>
          </div>

          <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            ClaimPilot AI separates registered user workspaces from temporary guest sessions. Below is an accurate
            description of how each category of data is currently handled by the application.
          </p>

          <div className="stack-md" style={{ borderTop: '1px solid var(--border)', paddingTop: 18 }}>
            <section className="stack-sm" style={{ gap: 6 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>What we store &amp; why</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                For registered accounts, the application stores your profile (name, email address, optional phone number,
                country, and theme/notification preferences), hashed password, active session records, registered product
                details, uploaded documents, claim drafts, investigation results, source references, and reminders in the
                application database. This information is stored so you can manage your product passport, revisit claim
                history, and reuse uploaded invoices across future claims.
              </p>
            </section>

            <section className="stack-sm" style={{ gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Uploaded invoices &amp; supporting documents</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                When you upload a document to your account Vault or Product Passport, image files are validated and
                re-encoded before storage, and files are placed in a protected storage directory outside publicly
                accessible static folders. Documents are served only through authenticated endpoints that verify account
                ownership. In the standalone guest workflow, uploaded invoice bytes are processed in memory during
                extraction and are not saved to your permanent account Vault.
              </p>
            </section>

            <section className="stack-sm" style={{ gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Extracted invoice data, claim history &amp; reports</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                Extracted invoice fields (including any manual edits you make), reported issue descriptions, research
                sources, agent activity logs, assessment snapshots, and claim status history are retained inside your
                account in the database. When you generate a Warranty Claim Report PDF, the report snapshot is stored
                alongside the claim version history in the database; the PDF file itself is rendered dynamically on
                download.
              </p>
            </section>

            <section className="stack-sm" style={{ gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Temporary guest &amp; processing data</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                Guest demonstration sessions are held in bounded server memory rather than saved to a registered user
                account, and expire automatically after the configured session TTL (default: 120 minutes) or when the
                backend service restarts. Non-personal manufacturer policy search snippets may also be cached briefly in
                memory (default TTL: 60 minutes) without storing customer names, invoice numbers, or seller details.
              </p>
            </section>

            <section className="stack-sm" style={{ gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Retention duration &amp; deletion</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                Registered account records and Vault documents do not have an automated expiry timer — they remain stored
                until you delete an individual product, document, claim, or your entire account from Settings. Deleting
                your account removes your database records and triggers removal of associated Vault files that are no
                longer referenced. You can also export your account data as JSON at any time from Settings.
              </p>
            </section>

            <section className="stack-sm" style={{ gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Operational limitations</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                No formal regulatory compliance certification or independent third-party audit is claimed. Uploaded
                invoice files are not encrypted at rest by the application itself beyond host-level filesystem
                protections. On ephemeral free-tier hosting environments without a mounted persistent volume, server
                restarts or redeployments may clear stored database records and uploaded files.
              </p>
            </section>
          </div>
        </article>

        <div className="workspace-grid">
          <div className="card stack-sm">
            <div className="inline-actions"><Lock size={18} color="var(--success)" aria-hidden="true" /><h2 className="card-title">Account Protection</h2></div>
            <p className="text-muted text-sm" style={{ lineHeight: 1.6 }}>
              Passwords are hashed with Argon2id. Authenticated sessions use SHA-256-hashed opaque tokens stored in
              HttpOnly SameSite cookies with CSRF token checks on state-changing requests. Backend queries verify
              account ownership on every protected operation.
            </p>
          </div>
          <div className="card stack-sm">
            <div className="inline-actions"><Server size={18} color="var(--text)" aria-hidden="true" /><h2 className="card-title">External AI &amp; Research Services</h2></div>
            <p className="text-muted text-sm" style={{ lineHeight: 1.6 }}>
              Your data does not remain strictly local during investigation. Invoice extraction and eligibility reasoning
              send relevant content to the Google Gemini API, and warranty research sends product-level queries (with
              invoice numbers, prices, and seller names stripped) to the Tavily Search API. API credentials stay strictly
              on the backend.
            </p>
          </div>
        </div>

        <div className="card stack-sm">
          <div className="inline-actions"><AlertTriangle size={18} color="var(--warning)" aria-hidden="true" /><h2 className="card-title">Responsible AI Boundaries</h2></div>
          <p className="text-muted text-sm" style={{ lineHeight: 1.6 }}>
            ClaimPilot AI never guarantees warranty approval, never fabricates source citations, and never sends emails
            automatically. Uploaded documents and retrieved webpages are treated as untrusted data to reduce prompt
            injection risks.
          </p>
        </div>

        <div id="terms" className="card stack-sm" style={{ scrollMarginTop: 'calc(var(--navbar-height) + 16px)' }}>
          <div className="inline-actions"><FileText size={18} color="var(--text)" aria-hidden="true" /><h2 className="card-title">Terms &amp; Conditions Summary</h2></div>
          <p className="text-muted text-sm" style={{ lineHeight: 1.6 }}>
            ClaimPilot AI provides preliminary, evidence-based warranty research and claim preparation assistance.
            It does not constitute legal advice or a manufacturer warranty determination. Final eligibility is always
            decided by the manufacturer or authorised service provider following product inspection.
          </p>
        </div>

        <div className="alert alert-warning">
          <ShieldAlert size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">
            <strong>Hosting &amp; database note:</strong> The current database and file storage architecture is suited
            for demonstration and moderate usage. Dedicated managed database hosting and object storage are recommended
            before scaling to public multi-user production traffic.
          </div>
        </div>
      </div>
    </section>
  );
}
