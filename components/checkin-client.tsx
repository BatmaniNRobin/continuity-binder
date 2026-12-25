"use client";

import { useState } from "react";
import { useHashParam } from "./use-hash-param";

export function CheckinClient({ binderId }: { binderId: string }) {
  const hashToken = useHashParam("token");
  const [manualToken, setManualToken] = useState<string | null>(null);
  const token = manualToken ?? hashToken;
  const [tokenInput, setTokenInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);


  async function checkIn(value = token) {
    if (!value) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/binders/${binderId}/checkin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: value })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not record check-in");
      window.history.replaceState(null, "", window.location.pathname);
      setSuccess(`Check-in recorded. Next check-in is due ${new Date(body.nextDueAt).toLocaleString()}.`);
    } catch (checkinError) {
      setError(checkinError instanceof Error ? checkinError.message : "Could not record check-in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card narrow-card checkin-card">
      <p className="eyebrow">continuity-binder</p>
      <h1>Confirm check-in</h1>
      <p className="muted">
        Press the button only if you are the binder owner or an authorized delegate. This resets the dead-man timer.
      </p>
      {success ? <p className="success-text">{success}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!success && token ? (
        <button type="button" className="button large-button" onClick={() => void checkIn()} disabled={busy}>
          {busy ? "Recording…" : "Confirm I am available"}
        </button>
      ) : null}
      {!success && !token ? (
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            const value = tokenInput.trim();
            setManualToken(value);
            void checkIn(value);
          }}
        >
          <label>
            One-time check-in token
            <input value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} required />
          </label>
          <button type="submit" className="button" disabled={busy}>Confirm check-in</button>
        </form>
      ) : null}
    </section>
  );
}
