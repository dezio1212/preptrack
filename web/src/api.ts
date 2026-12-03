import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';

export class GalatApi extends Error {
  constructor(
    pesan: string,
    public readonly status: number,
    public readonly detail: string[] = [],
  ) {
    super(pesan);
  }
}

async function minta<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const teks = await res.text();
  let data: unknown = null;
  try {
    data = teks ? JSON.parse(teks) : null;
  } catch {
    data = teks;
  }
  if (!res.ok) {
    const d = data as { galat?: string; detail?: string[] } | null;
    throw new GalatApi(d?.galat ?? `Permintaan gagal (HTTP ${res.status})`, res.status, d?.detail ?? []);
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => minta<T>('GET', url),
  post: <T>(url: string, body?: unknown) => minta<T>('POST', url, body ?? {}),
  put: <T>(url: string, body: unknown) => minta<T>('PUT', url, body),
  patch: <T>(url: string, body: unknown) => minta<T>('PATCH', url, body),
  del: <T = void>(url: string) => minta<T>('DELETE', url),
};

export function useKueri<T>(url: string | null, opsi: Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'> = {}) {
  return useQuery<T>({
    queryKey: [url],
    queryFn: () => api.get<T>(url!),
    enabled: !!url && opsi.enabled !== false,
    ...opsi,
  });
}

/** Mutasi yang menyegarkan semua data setelah berhasil (aplikasi kecil: cukup sederhana). */
export function useMutasi<TBody, TRes = unknown>(fn: (b: TBody) => Promise<TRes>, opsi: { sukses?: (r: TRes) => void } = {}) {
  const qc = useQueryClient();
  return useMutation<TRes, GalatApi, TBody>({
    mutationFn: fn,
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      opsi.sukses?.(r);
    },
  });
}
