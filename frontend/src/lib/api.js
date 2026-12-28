const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const API_BASE =
  import.meta.env.VITE_API_URL || (isLocal ? '/api' : 'https://velink-crm-api.onrender.com/api');

export function getToken() {
  return localStorage.getItem('velink_token');
}

export function setAuth(token, user) {
  localStorage.setItem('velink_token', token);
  localStorage.setItem('velink_user', JSON.stringify(user));
}

export function getStoredUser() {
  const raw = localStorage.getItem('velink_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearAuth() {
  localStorage.removeItem('velink_token');
  localStorage.removeItem('velink_user');
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      typeof data.detail === 'string'
        ? data.detail
        : data.detail?.message || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.detail = data.detail;
    throw err;
  }
  return data;
}
