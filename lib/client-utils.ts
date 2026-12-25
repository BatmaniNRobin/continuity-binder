export function hashParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
  const params = new URLSearchParams(hash);
  return params.get(name);
}

export function fragmentUrl(path: string, params: Record<string, string>): string {
  const search = new URLSearchParams(params);
  return `${window.location.origin}${path}#${search.toString()}`;
}

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function inputValue(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): string {
  return event.target.value;
}
