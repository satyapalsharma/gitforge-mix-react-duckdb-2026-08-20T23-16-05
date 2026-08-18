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
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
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

  // Schedule API methods
  listSchedules: (notebookId: string) =>
    api.get<any[]>(`/notebooks/${notebookId}/schedules`),

  createSchedule: (notebookId: string, data: { query: string; interval: 'hourly' | 'daily' }) =>
    api.post(`/notebooks/${notebookId}/schedules`, data),

  updateSchedule: (scheduleId: string, data: { status: 'active' | 'paused' }) =>
    api.patch(`/schedules/${scheduleId}`, data),

  deleteSchedule: (scheduleId: string) =>
    api.delete(`/schedules/${scheduleId}`),
};
