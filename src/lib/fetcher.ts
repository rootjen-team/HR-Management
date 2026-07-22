export class FetchError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function fetcher<T = unknown>(url: string): Promise<T> {
  // SWR owns the client cache. Do not let the browser serve an older API
  // response when SWR asks us to revalidate it.
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();

  if (!res.ok) {
    throw new FetchError(
      (data as { error?: string }).error || "Request failed",
      res.status
    );
  }

  return data as T;
}
