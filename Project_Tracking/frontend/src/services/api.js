const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `API Error (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),
  getConfig: () => request('/config'),
  updateConfig: (payload) => request('/config', { method: 'PUT', body: JSON.stringify(payload) }),
  resetConfigDefaults: () => request('/config/reset-defaults', { method: 'POST' }),

  getWorkItems: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/work-items${qs ? `?${qs}` : ''}`);
  },
  createWorkItem: (payload) => request('/work-items', { method: 'POST', body: JSON.stringify(payload) }),
  updateWorkItem: (id, payload) => request(`/work-items/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteWorkItem: (id) => request(`/work-items/${id}`, { method: 'DELETE' }),
  bulkDeleteWorkItems: (ids) => request('/work-items/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),
  bulkUpdateWorkItems: (ids, updates) =>
    request('/work-items/bulk-update', { method: 'POST', body: JSON.stringify({ ids, updates }) }),
  bulkImportWorkItems: (items, mode = 'upsert') =>
    request('/work-items/bulk-import', { method: 'POST', body: JSON.stringify({ items, mode }) }),

  getDeployments: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/deployments${qs ? `?${qs}` : ''}`);
  },
  createDeployment: (payload) => request('/deployments', { method: 'POST', body: JSON.stringify(payload) }),
  updateDeployment: (id, payload) => request(`/deployments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDeployment: (id) => request(`/deployments/${id}`, { method: 'DELETE' }),
  bulkImportDeployments: (items) =>
    request('/deployments/bulk-import', { method: 'POST', body: JSON.stringify({ items }) }),

  sendEmail: (payload) => request('/email/send', { method: 'POST', body: JSON.stringify(payload) }),

  getTodos: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/todos${qs ? `?${qs}` : ''}`);
  },
  createTodo: (payload) => request('/todos', { method: 'POST', body: JSON.stringify(payload) }),
  updateTodo: (id, payload) => request(`/todos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTodo: (id) => request(`/todos/${id}`, { method: 'DELETE' }),
  bulkDeleteTodos: (ids) => request('/todos/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),

  getNotes: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/notes${qs ? `?${qs}` : ''}`);
  },
  createNote: (payload) => request('/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id, payload) => request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  bulkImportNotes: (items) => request('/notes/bulk-import', { method: 'POST', body: JSON.stringify({ items }) }),

  getLinks: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/links${qs ? `?${qs}` : ''}`);
  },
  createLink: (payload) => request('/links', { method: 'POST', body: JSON.stringify(payload) }),
  updateLink: (id, payload) => request(`/links/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLink: (id) => request(`/links/${id}`, { method: 'DELETE' }),
  bulkImportLinks: (items) => request('/links/bulk-import', { method: 'POST', body: JSON.stringify({ items }) })
};
