import { serverEnv } from "./env";

export async function publishNtfy(input: {
  topic: string;
  title: string;
  message: string;
  clickUrl?: string;
  priority?: 1 | 2 | 3 | 4 | 5;
}): Promise<{ ok: boolean; status: number; error?: string }> {
  const env = serverEnv();
  const headers: Record<string, string> = {
    Title: input.title,
    Priority: String(input.priority ?? 3),
    Tags: "continuity-binder"
  };
  if (input.clickUrl) headers.Click = input.clickUrl;
  if (env.ntfyToken) headers.Authorization = `Bearer ${env.ntfyToken}`;

  try {
    const response = await fetch(`${env.ntfyBaseUrl}/${encodeURIComponent(input.topic)}`, {
      method: "POST",
      headers,
      body: input.message
    });
    if (!response.ok) {
      return { ok: false, status: response.status, error: `ntfy returned HTTP ${response.status}` };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    return { ok: false, status: 0, error: error instanceof Error ? error.message : "Unknown ntfy error" };
  }
}
