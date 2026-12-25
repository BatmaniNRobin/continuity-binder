"use client";

import type { VaultRecord } from "@/lib/vault";

type ArrayKey = "accounts" | "recoverySteps" | "contacts" | "documents";

type ItemOf<K extends ArrayKey> = VaultRecord[K][number];

function newId(): string {
  return crypto.randomUUID();
}

export function VaultEditor({ vault, onChange }: { vault: VaultRecord; onChange: (next: VaultRecord) => void }) {
  function update(patch: Partial<VaultRecord>) {
    onChange({ ...vault, ...patch });
  }

  function updateItem<K extends ArrayKey>(key: K, id: string, patch: Partial<ItemOf<K>>) {
    const items = vault[key] as Array<{ id: string }>;
    const nextItems = items.map((item) => (item.id === id ? { ...item, ...patch } : item));
    onChange({ ...vault, [key]: nextItems });
  }

  function removeItem(key: ArrayKey, id: string) {
    const items = vault[key] as Array<{ id: string }>;
    onChange({ ...vault, [key]: items.filter((item) => item.id !== id) });
  }

  function addItem<K extends ArrayKey>(key: K, item: ItemOf<K>) {
    onChange({ ...vault, [key]: [...vault[key], item] });
  }

  return (
    <div className="vault-editor">
      <section className="card">
        <h2>Overview</h2>
        <div className="form-grid">
          <label>
            Owner display name
            <input value={vault.ownerDisplayName} onChange={(event) => update({ ownerDisplayName: event.target.value })} />
          </label>
          <label>
            Summary
            <textarea rows={4} value={vault.summary} onChange={(event) => update({ summary: event.target.value })} />
          </label>
          <label>
            Emergency instructions
            <textarea rows={7} value={vault.emergencyInstructions} onChange={(event) => update({ emergencyInstructions: event.target.value })} />
          </label>
        </div>
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>Accounts</h2>
          <button
            type="button"
            className="button secondary small"
            onClick={() => addItem("accounts", { id: newId(), name: "", institution: "", username: "", notes: "" })}
          >
            Add account
          </button>
        </div>
        {vault.accounts.length === 0 ? <p className="muted">No accounts yet.</p> : null}
        {vault.accounts.map((account) => (
          <article key={account.id} className="item-card edit-item">
            <div className="field-row">
              <label>Name<input value={account.name} onChange={(event) => updateItem("accounts", account.id, { name: event.target.value })} /></label>
              <label>Institution<input value={account.institution} onChange={(event) => updateItem("accounts", account.id, { institution: event.target.value })} /></label>
              <label>Username<input value={account.username} onChange={(event) => updateItem("accounts", account.id, { username: event.target.value })} /></label>
            </div>
            <label>Recovery notes<textarea rows={3} value={account.notes} onChange={(event) => updateItem("accounts", account.id, { notes: event.target.value })} /></label>
            <button type="button" className="button danger small" onClick={() => removeItem("accounts", account.id)}>Remove</button>
          </article>
        ))}
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>Recovery steps</h2>
          <button
            type="button"
            className="button secondary small"
            onClick={() => addItem("recoverySteps", { id: newId(), title: "", details: "" })}
          >
            Add step
          </button>
        </div>
        {vault.recoverySteps.length === 0 ? <p className="muted">No recovery steps yet.</p> : null}
        {vault.recoverySteps.map((step, index) => (
          <article key={step.id} className="item-card edit-item">
            <label>Step {index + 1} title<input value={step.title} onChange={(event) => updateItem("recoverySteps", step.id, { title: event.target.value })} /></label>
            <label>Details<textarea rows={4} value={step.details} onChange={(event) => updateItem("recoverySteps", step.id, { details: event.target.value })} /></label>
            <button type="button" className="button danger small" onClick={() => removeItem("recoverySteps", step.id)}>Remove</button>
          </article>
        ))}
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>People to contact</h2>
          <button
            type="button"
            className="button secondary small"
            onClick={() => addItem("contacts", { id: newId(), name: "", relationship: "", phone: "", email: "", notes: "" })}
          >
            Add contact
          </button>
        </div>
        {vault.contacts.length === 0 ? <p className="muted">No contacts yet.</p> : null}
        {vault.contacts.map((contact) => (
          <article key={contact.id} className="item-card edit-item">
            <div className="field-row">
              <label>Name<input value={contact.name} onChange={(event) => updateItem("contacts", contact.id, { name: event.target.value })} /></label>
              <label>Relationship<input value={contact.relationship} onChange={(event) => updateItem("contacts", contact.id, { relationship: event.target.value })} /></label>
              <label>Phone<input value={contact.phone} onChange={(event) => updateItem("contacts", contact.id, { phone: event.target.value })} /></label>
              <label>Email<input value={contact.email} onChange={(event) => updateItem("contacts", contact.id, { email: event.target.value })} /></label>
            </div>
            <label>Notes<textarea rows={3} value={contact.notes} onChange={(event) => updateItem("contacts", contact.id, { notes: event.target.value })} /></label>
            <button type="button" className="button danger small" onClick={() => removeItem("contacts", contact.id)}>Remove</button>
          </article>
        ))}
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>Important documents</h2>
          <button
            type="button"
            className="button secondary small"
            onClick={() => addItem("documents", { id: newId(), name: "", location: "", notes: "" })}
          >
            Add document
          </button>
        </div>
        {vault.documents.length === 0 ? <p className="muted">No documents yet.</p> : null}
        {vault.documents.map((document) => (
          <article key={document.id} className="item-card edit-item">
            <div className="field-row">
              <label>Name<input value={document.name} onChange={(event) => updateItem("documents", document.id, { name: event.target.value })} /></label>
              <label>Location<input value={document.location} onChange={(event) => updateItem("documents", document.id, { location: event.target.value })} /></label>
            </div>
            <label>Notes<textarea rows={3} value={document.notes} onChange={(event) => updateItem("documents", document.id, { notes: event.target.value })} /></label>
            <button type="button" className="button danger small" onClick={() => removeItem("documents", document.id)}>Remove</button>
          </article>
        ))}
      </section>
    </div>
  );
}
