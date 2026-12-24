export const requestAccess = async ({ name, email, note, website, plan }: { name: string; email: string; note: string; website: string; plan: string }) => {
  const baseUrl = (import.meta.env.VITE_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";
  const response = await fetch(`${baseUrl}/public/contact`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, website, subject: `Access request: ${plan}`, message: `Requested plan: ${plan}\n\n${note}`.trim() }),
  }).catch(() => null);
  if (response?.ok) return;
  if (response?.status === 429) throw new Error("Too many requests. Please wait a minute and try again.");
  const payload = await response?.json().catch(() => null);
  throw new Error(Object.values((payload?.errors ?? {}) as Record<string, string[]>).flat()[0] || "Unable to send your request. Please try again.");
};
