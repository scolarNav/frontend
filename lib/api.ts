const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export class ApiError extends Error {
  status: number;
  /** Machine-readable code from the API, e.g. "EARLY_ACCESS" when the site is invite-only. */
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** The API turned this person away because the site is invite-only. They are on the waitlist. */
export const isEarlyAccessError = (err: unknown): err is ApiError =>
  err instanceof ApiError && err.code === "EARLY_ACCESS";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("ScolarNav_token");
}

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, headers, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (rest.body !== undefined && !(rest.body instanceof FormData)) {
    finalHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getToken();
    if (token) finalHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers: finalHeaders });

  let data: any = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    throw new ApiError(data?.error || "Something went wrong. Please try again.", res.status, data?.code);
  }

  return data as T;
}

export const api = {
  get: <T,>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: "GET" }),
  post: <T,>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: "POST",
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    }),
  patch: <T,>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  put: <T,>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body: body ? JSON.stringify(body) : undefined }),
  delete: <T,>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE", body: body ? JSON.stringify(body) : undefined }),
};

/**
 * Multipart POST that reports upload progress (fetch cannot) and can be cancelled. Same auth header and
 * error shape as `request`: a failed response rejects with ApiError carrying the API's `error` message.
 */
export function postFormWithProgress<T>(
  path: string,
  form: FormData,
  onProgress: (loaded: number, total: number) => void
): { promise: Promise<T>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open("POST", `${API_BASE}${path}`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded, e.total); };
    xhr.onload = () => {
      let data: any = null;
      try { data = xhr.responseText ? JSON.parse(xhr.responseText) : null; } catch { data = null; }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else reject(new ApiError(data?.error || "Something went wrong. Please try again.", xhr.status));
    };
    xhr.onerror = () => reject(new ApiError("Could not reach the server. Check your connection and try again.", 0));
    xhr.onabort = () => reject(new ApiError("Upload cancelled.", 0));
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}

export function setToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem("ScolarNav_token", token);
}

export function clearToken() {
  if (typeof window !== "undefined") localStorage.removeItem("ScolarNav_token");
}

/** Downloads a file from an authenticated endpoint (a plain link cannot send the login token). */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    let message = "Could not download the file. Please try again.";
    try {
      message = (await res.json())?.error || message;
    } catch {
      /* keep the default message */
    }
    throw new ApiError(message, res.status);
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
