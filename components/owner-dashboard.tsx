"use client";

import { useCallback, useEffect, useState } from "react";
import { useHashParam } from "./use-hash-param";
import { decryptVaultWithPassphrase, encryptVaultWithKey, type KdfParams } from "@/lib/crypto/vault-crypto";
import { parseVaultJson, serializeVault, vaultSchema, type VaultRecord } from "@/lib/vault";
import { VaultEditor } from "./vault-editor";

interface BinderStatus {
  id: string;
  state: "active" | "released";
  lastCheckinAt: string;
  nextDueAt: string;
  releasedAt: string | null;
  checkinIntervalDays: number;
  graceDays: number;
  shareThreshold: number;
  shareCount: number;
}

interface OwnerBinderResponse {
  role: "owner";
  status: BinderStatus;
  ciphertext: string;
  wrappedKey: string;
  kdf: KdfParams;
}

export function OwnerDashboard({ binderId }: { binderId: string }) {
  const hashOwnerToken = useHashParam("owner");
  const [manualOwnerToken, setManualOwnerToken] = useState<string | null>(null);
  const ownerToken = manualOwnerToken ?? hashOwnerToken;
  const [tokenInput, setTokenInput] = useState("");
  const [binder, setBinder] = useState<OwnerBinderResponse | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [vault, setVault] = useState<VaultRecord | null>(null);
  const [vaultKey, setVaultKey] = useState<Uint8Array | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBinder = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/binders/${binderId}`, { headers: { "x-owner-token": token }, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load binder");
      setBinder(body as OwnerBinderResponse);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load binder");
    } finally {
      setLoading(false);
    }
  }, [binderId]);

  useEffect(() => {
    if (!ownerToken) return;
    const timeout = window.setTimeout(() => void loadBinder(ownerToken), 0);
    return () => window.clearTimeout(timeout);
  }, [loadBinder, ownerToken]);

  function submitToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tokenInput.trim()) return;
    const token = tokenInput.trim();
    window.history.replaceState(null, "", `#owner=${encodeURIComponent(token)}`);
    setManualOwnerToken(token);
  }

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!binder) return;
    setBusyAction("unlock");
    setError(null);
    try {
      const decrypted = await decryptVaultWithPassphrase({
        passphrase,
        wrappedKeyEnvelope: binder.wrappedKey,
        vaultEnvelope: binder.ciphertext,
        kdf: binder.kdf
      });
      const parsed = parseVaultJson(decrypted.plaintextJson);
      setVault(parsed);
      setVaultKey(decrypted.vaultKey);
      setPassphrase("");
      setNotice("Unlocked locally. Plaintext remains in this browser tab only.");
    } catch (unlockError) {
      setError(unlockError instanceof Error ? unlockError.message : "Could not unlock binder");
    } finally {
      setBusyAction(null);
    }
  }

  async function save() {
    if (!binder || !vault || !vaultKey || !ownerToken) return;
    setBusyAction("save");
    setError(null);
    setNotice(null);
    try {
      vaultSchema.parse(vault);
      const ciphertext = await encryptVaultWithKey(vaultKey, serializeVault(vault));
      const response = await fetch(`/api/binders/${binderId}`, {
        method: "PUT",
        headers: { "content-type": "application/json", "x-owner-token": ownerToken },
        body: JSON.stringify({ ciphertext })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not save encrypted binder");
      setNotice("Encrypted changes saved.");
      await loadBinder(ownerToken);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save encrypted binder");
    } finally {
      setBusyAction(null);
    }
  }

  async function checkIn() {
    if (!ownerToken) return;
    setBusyAction("checkin");
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/binders/${binderId}/checkin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: ownerToken })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not record check-in");
      setNotice(`Check-in recorded. Next due ${new Date(body.nextDueAt).toLocaleString()}.`);
      await loadBinder(ownerToken);
    } catch (checkinError) {
      setError(checkinError instanceof Error ? checkinError.message : "Could not record check-in");
    } finally {
      setBusyAction(null);
    }
  }

  function lock() {
    vaultKey?.fill(0);
    setVaultKey(null);
    setVault(null);
    setNotice("Locked. Local plaintext was discarded by this tab.");
  }

  if (!ownerToken) {
    return (
      <section className="card narrow-card">
        <h1>Owner dashboard</h1>
        <p className="muted">Paste the owner token from your saved owner link. It is sent as a header, never as a URL path.</p>
        <form onSubmit={submitToken} className="form-grid">
          <label>
            Owner token
            <input value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} required />
          </label>
          <button className="button" type="submit">Open dashboard</button>
        </form>
      </section>
    );
  }

  return (
    <div>
      <section className="hero compact-hero">
        <p className="eyebrow">owner dashboard</p>
        <h1>Encrypted binder</h1>
        {loading ? <p>Loading ciphertext metadata…</p> : null}
        {binder ? (
          <div className="status-grid">
            <div><span>Status</span><strong>{binder.status.state}</strong></div>
            <div><span>Last check-in</span><strong>{new Date(binder.status.lastCheckinAt).toLocaleString()}</strong></div>
            <div><span>Next due</span><strong>{new Date(binder.status.nextDueAt).toLocaleString()}</strong></div>
            <div><span>Recovery threshold</span><strong>{binder.status.shareThreshold} of {binder.status.shareCount}</strong></div>
          </div>
        ) : null}
      </section>

      {error ? <p className="error-text card">{error}</p> : null}
      {notice ? <p className="success-text card">{notice}</p> : null}

      {binder && !vault ? (
        <section className="card narrow-card">
          <h2>Unlock locally</h2>
          <form onSubmit={unlock} className="form-grid">
            <label>
              Passphrase
              <input type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} required autoComplete="current-password" />
            </label>
            <div className="actions">
              <button className="button" type="submit" disabled={busyAction === "unlock"}>{busyAction === "unlock" ? "Unlocking…" : "Unlock"}</button>
              <button className="button secondary" type="button" onClick={checkIn} disabled={busyAction === "checkin"}>Check in now</button>
            </div>
          </form>
        </section>
      ) : null}

      {vault ? (
        <div>
          <section className="card toolbar-card">
            <div className="actions">
              <button type="button" className="button" onClick={save} disabled={busyAction === "save"}>{busyAction === "save" ? "Encrypting and saving…" : "Encrypt and save"}</button>
              <button type="button" className="button secondary" onClick={checkIn} disabled={busyAction === "checkin"}>Check in now</button>
              <button type="button" className="button secondary" onClick={lock}>Lock</button>
            </div>
            <p className="muted">All editing is local. Only an AES-GCM ciphertext envelope is uploaded.</p>
          </section>
          <VaultEditor vault={vault} onChange={setVault} />
        </div>
      ) : null}
    </div>
  );
}
