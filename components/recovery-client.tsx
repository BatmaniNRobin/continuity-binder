"use client";

import { useCallback, useEffect, useState } from "react";
import { useHashParam } from "./use-hash-param";
import { decryptVaultWithShares } from "@/lib/crypto/vault-crypto";
import { parseVaultJson, type VaultRecord } from "@/lib/vault";
import { VaultView } from "./vault-view";

interface RecoveryStatus {
  state: "active" | "released";
  nextDueAt: string;
  releasedAt: string | null;
  shareThreshold: number;
  shareCount: number;
}

interface RecoveryResponse {
  role: "recovery";
  status: RecoveryStatus;
  ciphertext?: string;
  error?: string;
}

export function RecoveryClient({ binderId }: { binderId: string }) {
  const hashRecoveryToken = useHashParam("recovery");
  const [manualRecoveryToken, setManualRecoveryToken] = useState<string | null>(null);
  const token = manualRecoveryToken ?? hashRecoveryToken;
  const [tokenInput, setTokenInput] = useState("");
  const [binder, setBinder] = useState<RecoveryResponse | null>(null);
  const [sharesText, setSharesText] = useState("");
  const [vault, setVault] = useState<VaultRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/binders/${binderId}`, {
        headers: { "x-recovery-token": value },
        cache: "no-store"
      });
      const body = (await response.json()) as RecoveryResponse;
      if (!response.ok && response.status !== 403) throw new Error(body.error ?? "Could not load recovery binder");
      if (!body.status) throw new Error("Recovery binder response was malformed");
      setBinder(body);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load recovery binder");
    } finally {
      setBusy(false);
    }
  }, [binderId]);

  useEffect(() => {
    if (!token) return;
    const timeout = window.setTimeout(() => void load(token), 0);
    return () => window.clearTimeout(timeout);
  }, [load, token]);

  function submitToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = tokenInput.trim();
    if (!value) return;
    window.history.replaceState(null, "", `#recovery=${encodeURIComponent(value)}`);
    setManualRecoveryToken(value);
  }

  async function reconstruct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!binder?.ciphertext) return;
    setBusy(true);
    setError(null);
    try {
      const shares = sharesText
        .split(/\n+/)
        .map((share) => share.trim())
        .filter(Boolean);
      const decrypted = await decryptVaultWithShares({ shares, vaultEnvelope: binder.ciphertext });
      setVault(parseVaultJson(decrypted.plaintextJson));
      decrypted.vaultKey.fill(0);
      setSharesText("");
    } catch (decryptError) {
      setError(decryptError instanceof Error ? decryptError.message : "Could not reconstruct and decrypt vault");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <section className="card narrow-card">
        <h1>Recovery access</h1>
        <p className="muted">Paste the recovery token distributed by the binder owner.</p>
        <form onSubmit={submitToken} className="form-grid">
          <label>Recovery token<input value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} required /></label>
          <button type="submit" className="button">Open recovery</button>
        </form>
      </section>
    );
  }

  return (
    <div>
      <section className="hero compact-hero">
        <p className="eyebrow">trusted-contact recovery</p>
        <h1>Recovery access</h1>
        {loadingMessage(busy, binder)}
      </section>
      {error ? <p className="error-text card">{error}</p> : null}

      {binder && binder.status.state !== "released" ? (
        <section className="card narrow-card">
          <h2>Not released yet</h2>
          <p>
            The owner check-in grace period has not elapsed. The server will release ciphertext to this recovery link only
            after the dead-man timer expires.
          </p>
          <p className="muted">Currently scheduled check-in deadline: {new Date(binder.status.nextDueAt).toLocaleString()}</p>
        </section>
      ) : null}

      {binder?.ciphertext && !vault ? (
        <section className="card narrow-card">
          <h2>Reconstruct the vault key</h2>
          <p className="muted">
            Paste {binder.status.shareThreshold} or more key shares, one per line. Reconstruction and decryption happen locally in this browser tab.
          </p>
          <form onSubmit={reconstruct} className="form-grid">
            <label>
              Key shares
              <textarea rows={8} value={sharesText} onChange={(event) => setSharesText(event.target.value)} required />
            </label>
            <button type="submit" className="button" disabled={busy}>{busy ? "Reconstructing…" : "Decrypt locally"}</button>
          </form>
        </section>
      ) : null}

      {vault ? <VaultView vault={vault} /> : null}
    </div>
  );
}

function loadingMessage(busy: boolean, binder: RecoveryResponse | null) {
  if (busy) return <p>Loading…</p>;
  if (!binder) return null;
  return (
    <div className="status-grid">
      <div><span>Status</span><strong>{binder.status.state}</strong></div>
      <div><span>Threshold</span><strong>{binder.status.shareThreshold} of {binder.status.shareCount}</strong></div>
      <div><span>Released</span><strong>{binder.status.releasedAt ? new Date(binder.status.releasedAt).toLocaleString() : "No"}</strong></div>
    </div>
  );
}
