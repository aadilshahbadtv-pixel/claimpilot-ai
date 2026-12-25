import { AlertTriangle, Database, FileText, Lock, Mail, Server, ShieldAlert } from 'lucide-react';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPage() {
  useDocumentMeta({
    title: 'Privacy, Terms & Security',
    description: 'How ClaimPilot AI protects documents, handles external AI processing, and stores user data.',
  });

  return (
    <section className="lp-section">
      <div className="lp-inner stack-lg">
        <div>
          <div className="lp-eyebrow">Privacy &amp; security</div>
          <h1 className="lp-h1" style={{ fontSize: 'var(--text-section)', marginBottom: 10 }}>
            Privacy, Security &amp; Terms
          </h1>
          <p className="lp-lead">
            Accurate details about what ClaimPilot AI stores, how external AI and search APIs are used,
            and the controls available to you.
          </p>
        </div>

        <div className="workspace-grid">
          <div className="card stack-sm">
            <div className="inline-actions"><Lock size={18} color="var(--success)" /><h2 className="card-title">Account Protection</h2></div>
            <p className="text-muted text-sm">
              Passwords are hashed with Argon2id. Sessions use opaque SHA-256-hashed tokens in HttpOnly SameSite cookies
              with CSRF token checks on state-changing requests. Every backend query enforces ownership.
            </p>
          </div>
          <div className="card stack-sm">
            <div className="inline-actions"><Database size={18} color="var(--info)" /><h2 className="card-title">Storage &amp; Retention</h2></div>
            <p className="text-muted text-sm">
              Registered accounts persist in local SQLite (<code>backend/data/claimpilot.db</code>) and uploaded Vault files
              store validated re-encoded bytes outside public static directories. Export JSON or delete your account anytime in Settings.
            </p>
          </div>
          <div className="card stack-sm">
            <div className="inline-actions"><Server size={18} color="var(--text)" /><h2 className="card-title">External AI &amp; Research</h2></div>
            <p className="text-muted text-sm">
              Invoice extraction and reasoning use Google Gemini; warranty research uses Tavily. API credentials stay
              strictly on the backend. Invoice numbers, prices, and seller names are excluded from search queries.
            </p>
          </div>
          <div className="card stack-sm">
            <div className="inline-actions"><AlertTriangle size={18} color="var(--warning)" /><h2 className="card-title">Responsible AI Boundaries</h2></div>
            <p className="text-muted text-sm">
              ClaimPilot never guarantees approval, never fabricates sources, and never sends emails automatically.
              Uploaded documents and retrieved webpages are treated as untrusted data to resist prompt injection.
            </p>
          </div>
        </div>

        <div id="terms" className="card stack-sm" style={{ scrollMarginTop: 'calc(var(--navbar-height) + 16px)' }}>
          <div className="inline-actions"><FileText size={18} color="var(--accent-secondary)" /><h2 className="card-title">Terms &amp; Conditions Summary</h2></div>
          <p className="text-muted text-sm">
            ClaimPilot AI provides preliminary, evidence-based warranty research and claim preparation assistance.
            It does not constitute legal advice or a manufacturer warranty determination. Final eligibility is always
            decided by the manufacturer or authorised service provider following product inspection.
          </p>
          <p className="text-muted text-sm">
            Formal production Terms &amp; Conditions text has not yet been finalised for public deployment; this local
            build is intended for hackathon demonstration and evaluation.
          </p>
        </div>

        <div id="contact" className="card stack-sm" style={{ scrollMarginTop: 'calc(var(--navbar-height) + 16px)' }}>
          <div className="inline-actions"><Mail size={18} color="var(--accent-secondary)" /><h2 className="card-title">Contact</h2></div>
          <p className="text-muted text-sm">
            No public support email address is configured in this local development build. For hackathon evaluation,
            contact the ClaimPilot AI team directly through the AI Agent Hackathon 2026 submission channel.
          </p>
        </div>

        <div className="alert alert-warning">
          <ShieldAlert size={18} className="alert-icon" />
          <div className="alert-content">
            <strong>Deployment note:</strong> SQLite and local disk storage are designed for local demonstrations.
            Migrate to managed Postgres, HTTPS-only cookies, and object storage before public multi-user hosting.
          </div>
        </div>
      </div>
    </section>
  );
}
