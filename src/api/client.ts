const API_BASE = '/api';

function getAuthToken(): string | null {
  const token = localStorage.getItem('auth_token');
  return token;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ data: T }> {
  const token = getAuthToken();
  const url = `${API_BASE}${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const error = await response.json().catch(() => ({ error: 'Request failed' }));

  if (!response.ok) {
    throw new Error(error.error || 'Request failed');
  }

  const data = await response.json().catch(() => ({}));
  return { data } as { data: T };
}

export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, body?: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  put: <T>(endpoint: string, body?: unknown) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  patch: <T>(endpoint: string, body?: unknown) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  delete: <T>(endpoint: string) =>
    request<T>(endpoint, { method: 'DELETE' }),
};
