import { z } from "zod";

export const accountSchema = z.object({
  id: z.string(),
  name: z.string().max(200),
  institution: z.string().max(200),
  username: z.string().max(200),
  notes: z.string().max(4000)
});

export const recoveryStepSchema = z.object({
  id: z.string(),
  title: z.string().max(200),
  details: z.string().max(4000)
});

export const householdContactSchema = z.object({
  id: z.string(),
  name: z.string().max(200),
  relationship: z.string().max(200),
  phone: z.string().max(100),
  email: z.string().max(200),
  notes: z.string().max(2000)
});

export const importantDocumentSchema = z.object({
  id: z.string(),
  name: z.string().max(200),
  location: z.string().max(500),
  notes: z.string().max(2000)
});

export const vaultSchema = z.object({
  schemaVersion: z.literal(1),
  ownerDisplayName: z.string().max(200),
  summary: z.string().max(4000),
  emergencyInstructions: z.string().max(8000),
  accounts: z.array(accountSchema).max(200),
  recoverySteps: z.array(recoveryStepSchema).max(200),
  contacts: z.array(householdContactSchema).max(200),
  documents: z.array(importantDocumentSchema).max(200),
  updatedAt: z.string()
});

export type VaultRecord = z.infer<typeof vaultSchema>;
export type AccountRecord = z.infer<typeof accountSchema>;
export type RecoveryStepRecord = z.infer<typeof recoveryStepSchema>;
export type HouseholdContactRecord = z.infer<typeof householdContactSchema>;
export type ImportantDocumentRecord = z.infer<typeof importantDocumentSchema>;

export function createEmptyVault(now = new Date()): VaultRecord {
  return {
    schemaVersion: 1,
    ownerDisplayName: "",
    summary: "",
    emergencyInstructions: "",
    accounts: [],
    recoverySteps: [],
    contacts: [],
    documents: [],
    updatedAt: now.toISOString()
  };
}

export function createFictionalDemoVault(now = new Date()): VaultRecord {
  return {
    schemaVersion: 1,
    ownerDisplayName: "Fictional Example Owner",
    summary: "Demonstration record using fictional people, institutions, and instructions only.",
    emergencyInstructions:
      "This is synthetic demo data. In a real binder, write calm step-by-step instructions for the first 72 hours.",
    accounts: [
      {
        id: "demo-account-1",
        name: "Example checking account",
        institution: "Fictional Bank of Exampleville",
        username: "demo-user",
        notes: "No real credential belongs here. Record where recovery instructions live, not passwords."
      }
    ],
    recoverySteps: [
      {
        id: "demo-step-1",
        title: "Contact the executor",
        details: "Fictional step: call the example executor listed in the contacts section."
      }
    ],
    contacts: [
      {
        id: "demo-contact-1",
        name: "Alex Example",
        relationship: "Fictional executor",
        phone: "+1-555-0100",
        email: "alex.example@example.test",
        notes: "Example contact only."
      }
    ],
    documents: [
      {
        id: "demo-document-1",
        name: "Example will",
        location: "Fictional safe, example envelope",
        notes: "Synthetic example only."
      }
    ],
    updatedAt: now.toISOString()
  };
}

export function parseVaultJson(json: string): VaultRecord {
  return vaultSchema.parse(JSON.parse(json));
}

export function serializeVault(record: VaultRecord): string {
  return JSON.stringify({ ...record, updatedAt: new Date().toISOString() });
}
