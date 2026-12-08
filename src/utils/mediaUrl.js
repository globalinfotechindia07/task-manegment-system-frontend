import { API_BASE_URL } from '../config';

/**
 * Resolve a stored upload path (/uploads/...) or absolute/blob URL to a renderable browser src.
 */
export const resolveMediaUrl = (path) => {
  if (!path || typeof path !== 'string') return '';
  if (
    path.startsWith('blob:') ||
    path.startsWith('data:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  ) {
    return path;
  }
  const base = (API_BASE_URL || '').replace(/\/api\/?$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
};
