const API_BASE = '/api';

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const url = `${API_BASE}${endpoint}`;

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  if (token && !(options.body instanceof FormData)) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),
  put: <T>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),

  upload: <T>(endpoint: string, formData: FormData) =>
    request<T>(endpoint, {
      method: 'POST',
      body: formData,
    }),

  // Invite API methods
  sendInvite: (notebookId: string, inviteeEmail: string, role: 'viewer' | 'editor') =>
    api.post(`/notebooks/${notebookId}/invites`, { inviteeEmail, role }),

  getNotebookInvites: (notebookId: string) =>
    api.get<{ success: boolean; invites: any[] }>(`/notebooks/${notebookId}/invites`),

  getCollaborators: (notebookId: string) =>
    api.get<{ success: boolean; collaborators: any[] }>(`/notebooks/${notebookId}/collaborators`),

  revokeInvite: (notebookId: string, inviteId: string) =>
    api.delete(`/notebooks/${notebookId}/invites/${inviteId}`),

  removeCollaborator: (notebookId: string, userId: string) =>
    api.delete(`/notebooks/${notebookId}/collaborators/${userId}`),

  getMyInvites: () =>
    api.get<{ success: boolean; invites: any[] }>('/invites/me'),

  respondToInvite: (inviteId: string, accept: boolean) =>
    api.post(`/invites/${inviteId}/respond`, { accept }),

  importFile: (notebookId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.upload<{
      tableName: string;
      preview: Record<string, unknown>[];
      schema: { name: string; type: string }[];
      rowCount: number;
    }>(`/notebooks/${notebookId}/import`, formData);
  },
};
