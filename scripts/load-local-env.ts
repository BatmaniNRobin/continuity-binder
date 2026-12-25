import fs from "node:fs";
import path from "node:path";

let loadedLocalEnv = false;

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const values: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equals = trimmed.indexOf("=");
    if (equals <= 0) continue;
    const key = trimmed.slice(0, equals).trim();
    let value = trimmed.slice(equals + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

export function loadLocalEnv(root = process.cwd()): void {
  if (loadedLocalEnv) return;
  loadedLocalEnv = true;
  for (const file of [".env", ".env.local"]) {
    for (const [key, value] of Object.entries(parseEnvFile(path.join(root, file)))) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}
