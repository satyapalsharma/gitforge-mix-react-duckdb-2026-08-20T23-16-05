const API_BASE = '/api';

function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('auth_token');
  }
  return null;
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const url = `${API_BASE}${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...options?.headers,
    },
  });

  const error = await response.json().catch(() => ({ error: 'Request failed' }));

  if (!response.ok) {
    throw new Error(error.error || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Notebooks
  getNotebooks: () => request<any[]>('/notebooks'),
  getNotebook: (id: string) => request<any>(`/notebooks/${id}`),
  createNotebook: (data: any) =>
    request<any>('/notebooks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateNotebook: (id: string, data: any) =>
    request<any>(`/notebooks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteNotebook: (id: string) =>
    request<void>(`/notebooks/${id}`, { method: 'DELETE' }),

  // Query execution
  executeQuery: (notebookId: string, query: string) =>
    request<any>(`/notebooks/${notebookId}/query`, {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  // Query history
  getQueryHistory: (notebookId: string, limit?: number) =>
    request<any[]>(`/notebooks/${notebookId}/query-history?limit=${limit || 100}`),
  
  saveQueryHistory: (notebookId: string, queryText: string, resultReference?: string) =>
    request<any>(`/notebooks/${notebookId}/query-history`, {
      method: 'POST',
      body: JSON.stringify({ queryText, resultReference }),
    }),
  
  clearQueryHistory: (notebookId: string) =>
    request<void>(`/notebooks/${notebookId}/query-history`, { method: 'DELETE' }),

  // Profile
  getProfile: () => request<any>('/profile'),
  updateProfile: (data: any) =>
    request<any>('/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Stats
  getStats: () => request<any>('/stats'),
};
