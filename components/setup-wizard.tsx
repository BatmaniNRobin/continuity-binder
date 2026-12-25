"use client";

import { useMemo, useState } from "react";
import { fragmentUrl } from "@/lib/client-utils";
import { createEncryptedVault, randomToken, sha256Hex } from "@/lib/crypto/vault-crypto";
import { createEmptyVault, createFictionalDemoVault, serializeVault } from "@/lib/vault";
import { CopyButton } from "./copy-button";

interface CreationResult {
  binderId: string;
  ownerLink: string;
  recoveryLink: string;
  shares: string[];
  ownerToken: string;
  recoveryToken: string;
}

function makeTopic(prefix: string): string {
  return `${prefix}-${randomToken(9).replace(/[^A-Za-z0-9_-]/g, "")}`;
}

function parseTopics(value: string): string[] {
  return value
    .split(/[\n,]+/)
    .map((topic) => topic.trim())
    .filter(Boolean);
}

export function SetupWizard() {
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [shareCount, setShareCount] = useState(3);
  const [threshold, setThreshold] = useState(2);
  const [intervalDays, setIntervalDays] = useState(30);
  const [graceDays, setGraceDays] = useState(7);
  const [ownerTopic, setOwnerTopic] = useState(() => makeTopic("cb-owner"));
  const [contactTopicsText, setContactTopicsText] = useState(() =>
    [makeTopic("cb-contact-a"), makeTopic("cb-contact-b"), makeTopic("cb-contact-c")].join("\n")
  );
  const [useDemoData, setUseDemoData] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreationResult | null>(null);

  const contactTopics = useMemo(() => parseTopics(contactTopicsText), [contactTopicsText]);

  async function createBinder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (passphrase !== confirmPassphrase) {
      setError("Passphrases do not match");
      return;
    }
    if (passphrase.length < 12) {
      setError("Use a passphrase of at least 12 characters");
      return;
    }
    if (threshold > shareCount) {
      setError("The reconstruction threshold cannot exceed the number of shares");
      return;
    }
    if (contactTopics.length !== shareCount) {
      setError(`Enter exactly one contact ntfy topic per share (${shareCount} expected)`);
      return;
    }

    setBusy(true);
    let vaultKey: Uint8Array | null = null;
    try {
      const vault = useDemoData ? createFictionalDemoVault() : createEmptyVault();
      vault.ownerDisplayName = ownerName;
      const encrypted = await createEncryptedVault({
        passphrase,
        plaintextJson: serializeVault(vault),
        shareCount,
        threshold
      });
      vaultKey = encrypted.vaultKey;
      const ownerToken = randomToken();
      const recoveryToken = randomToken();
      const ownerTokenHash = (await sha256Hex(ownerToken)).toLowerCase();
      const recoveryTokenHash = (await sha256Hex(recoveryToken)).toLowerCase();

      const response = await fetch("/api/binders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ciphertext: encrypted.vaultEnvelope,
          wrappedKey: encrypted.wrappedKeyEnvelope,
          kdf: encrypted.kdf,
          shareThreshold: threshold,
          shareCount,
          checkinIntervalDays: intervalDays,
          graceDays,
          ownerTokenHash,
          recoveryTokenHash,
          ownerNtfyTopic: ownerTopic,
          contactNtfyTopics: contactTopics
        })
      });
      const body = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !body.id) throw new Error(body.error ?? "Could not create binder");

      const binderId = body.id;
      setResult({
        binderId,
        ownerToken,
        recoveryToken,
        ownerLink: fragmentUrl(`/binder/${binderId}`, { owner: ownerToken }),
        recoveryLink: fragmentUrl(`/recover/${binderId}`, { recovery: recoveryToken }),
        shares: encrypted.shares
      });
      setPassphrase("");
      setConfirmPassphrase("");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create binder");
    } finally {
      vaultKey?.fill(0);
      setBusy(false);
    }
  }

  if (result) {
    return (
      <section className="card wide-card">
        <h2>Binder created — save the recovery material now</h2>
        <p>
          These values are shown once. The server stores only ciphertext and token hashes, so it cannot recover a lost
          passphrase, owner link, recovery link, or key share.
        </p>
        <div className="secret-output">
          <div className="output-row">
            <span>Owner link</span>
            <code>{result.ownerLink}</code>
            <CopyButton value={result.ownerLink} />
          </div>
          <div className="output-row">
            <span>Recovery link</span>
            <code>{result.recoveryLink}</code>
            <CopyButton value={result.recoveryLink} />
          </div>
        </div>
        <h3>Key shares</h3>
        <p className="muted">
          Give one share to each trusted contact out-of-band. Any {threshold} of {shareCount} shares can reconstruct
          the vault key after the dead-man release.
        </p>
        <div className="share-list">
          {result.shares.map((share, index) => (
            <div className="output-row" key={share}>
              <span>Share {index + 1}</span>
              <code>{share}</code>
              <CopyButton value={share} />
            </div>
          ))}
        </div>
        <div className="actions">
          <a className="button" href={result.ownerLink}>Open owner dashboard</a>
          <button type="button" className="button secondary" onClick={() => setResult(null)}>Create another binder</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card wide-card">
      <h2>Create a binder</h2>
      <p className="muted">
        Generate random ntfy topics below, subscribe to them in your ntfy client, and keep them unguessable. Contact
        names and household data are encrypted inside the vault; ntfy topics are operational metadata stored by the server.
      </p>
      <form onSubmit={createBinder} className="form-grid">
        <label>
          Owner display name (encrypted)
          <input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} placeholder="Example Owner" />
        </label>
        <label>
          Passphrase
          <input type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} required minLength={12} autoComplete="new-password" />
        </label>
        <label>
          Confirm passphrase
          <input type="password" value={confirmPassphrase} onChange={(event) => setConfirmPassphrase(event.target.value)} required minLength={12} autoComplete="new-password" />
        </label>
        <div className="field-row">
          <label>
            Shares
            <input type="number" min={2} max={12} value={shareCount} onChange={(event) => setShareCount(Number(event.target.value))} />
          </label>
          <label>
            Threshold
            <input type="number" min={2} max={12} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
          </label>
          <label>
            Check-in every (days)
            <input type="number" min={1} max={365} value={intervalDays} onChange={(event) => setIntervalDays(Number(event.target.value))} />
          </label>
          <label>
            Grace period (days)
            <input type="number" min={1} max={90} value={graceDays} onChange={(event) => setGraceDays(Number(event.target.value))} />
          </label>
        </div>
        <label>
          Owner ntfy topic
          <input value={ownerTopic} onChange={(event) => setOwnerTopic(event.target.value)} required pattern="[A-Za-z0-9_-]{8,128}" />
        </label>
        <label>
          Trusted-contact ntfy topics (one per line)
          <textarea rows={5} value={contactTopicsText} onChange={(event) => setContactTopicsText(event.target.value)} required />
        </label>
        <label className="checkbox-label">
          <input type="checkbox" checked={useDemoData} onChange={(event) => setUseDemoData(event.target.checked)} />
          Seed with clearly fictional demo content
        </label>
        {error ? <p className="error-text">{error}</p> : null}
        <button type="submit" className="button" disabled={busy}>
          {busy ? "Encrypting and creating…" : "Create encrypted binder"}
        </button>
      </form>
    </section>
  );
}
