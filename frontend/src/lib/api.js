import axios from 'axios';

const KEY = 'civicsense.token';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let token = read();
let onExpired = () => {};

export const session = {
  get token() { return token; },
  set(value) {
    token = value;
    try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch { /* private mode: the session lasts until reload */ }
  },
  onExpired(fn) { onExpired = fn; },
};

export const api = axios.create({ baseURL: `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`, timeout: 60000 });
api.interceptors.request.use((c) => {
  if (token) c.headers.Authorization = `Bearer ${token}`;
  return c;
});
api.interceptors.response.use((r) => r, (e) => {
  if (e.response?.status === 401 && token) onExpired();
  return Promise.reject(e);
});

/** Turns any failure into { message, fields } that can be shown to a person. */
export function readError(e) {
  const body = e.response?.data?.error;
  const fields = Object.fromEntries((body?.details ?? []).map((d) => [d.field, d.message]));
  if (body) return { message: body.details?.length === 1 && !body.details[0].field ? body.details[0].message : body.message, fields };
  if (e.code === 'ECONNABORTED') return { message: 'The server took too long to answer. Please try again.', fields };
  if (e.response?.status >= 500 || e.request) return { message: 'The server cannot be reached. Check that the backend is running, then try again.', fields };
  return { message: e.message || 'Something went wrong', fields };
}
