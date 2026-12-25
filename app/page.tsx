import { SetupWizard } from "@/components/setup-wizard";

export default function HomePage() {
  return (
    <div>
      <section className="hero">
        <p className="eyebrow">continuity-binder</p>
        <h1>An encrypted household continuity record.</h1>
        <p className="lede">
          Record accounts, recovery steps, contacts, and instructions. Encryption and decryption happen only in your
          browser; the server stores ciphertext and operational metadata needed for check-in reminders.
        </p>
        <div className="warning-box">
          <strong>Development data warning:</strong> use only fictional/example information unless you have reviewed the
          threat model and completed the security checklist for your deployment.
        </div>
      </section>
      <SetupWizard />
    </div>
  );
}
