import type { VaultRecord } from "@/lib/vault";

export function VaultView({ vault }: { vault: VaultRecord }) {
  return (
    <div className="vault-view">
      <section className="card">
        <h2>Overview</h2>
        <dl className="summary-list">
          <dt>Owner</dt>
          <dd>{vault.ownerDisplayName || "Not provided"}</dd>
          <dt>Updated</dt>
          <dd>{new Date(vault.updatedAt).toLocaleString()}</dd>
        </dl>
        {vault.summary ? <p>{vault.summary}</p> : null}
        {vault.emergencyInstructions ? (
          <div>
            <h3>Emergency instructions</h3>
            <p className="preserve-lines">{vault.emergencyInstructions}</p>
          </div>
        ) : null}
      </section>

      <section className="card">
        <h2>Accounts</h2>
        {vault.accounts.length === 0 ? <p className="muted">No accounts recorded.</p> : null}
        {vault.accounts.map((account) => (
          <article key={account.id} className="item-card">
            <h3>{account.name || "Unnamed account"}</h3>
            <p><strong>Institution:</strong> {account.institution || "Not provided"}</p>
            <p><strong>Username:</strong> {account.username || "Not provided"}</p>
            {account.notes ? <p className="preserve-lines">{account.notes}</p> : null}
          </article>
        ))}
      </section>

      <section className="card">
        <h2>Recovery steps</h2>
        {vault.recoverySteps.length === 0 ? <p className="muted">No recovery steps recorded.</p> : null}
        <ol>
          {vault.recoverySteps.map((step) => (
            <li key={step.id}>
              <strong>{step.title || "Untitled step"}</strong>
              <p className="preserve-lines">{step.details}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h2>People to contact</h2>
        {vault.contacts.length === 0 ? <p className="muted">No contacts recorded.</p> : null}
        {vault.contacts.map((contact) => (
          <article key={contact.id} className="item-card">
            <h3>{contact.name || "Unnamed contact"}</h3>
            <p><strong>Relationship:</strong> {contact.relationship || "Not provided"}</p>
            <p><strong>Phone:</strong> {contact.phone || "Not provided"}</p>
            <p><strong>Email:</strong> {contact.email || "Not provided"}</p>
            {contact.notes ? <p className="preserve-lines">{contact.notes}</p> : null}
          </article>
        ))}
      </section>

      <section className="card">
        <h2>Important documents</h2>
        {vault.documents.length === 0 ? <p className="muted">No documents recorded.</p> : null}
        {vault.documents.map((document) => (
          <article key={document.id} className="item-card">
            <h3>{document.name || "Unnamed document"}</h3>
            <p><strong>Location:</strong> {document.location || "Not provided"}</p>
            {document.notes ? <p className="preserve-lines">{document.notes}</p> : null}
          </article>
        ))}
      </section>
    </div>
  );
}
