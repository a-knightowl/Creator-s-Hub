(() => {
  'use strict';

  const state = {
    user: null,
    page: 'feed',
    search: '',
    category: 'All',
    sort: 'latest',
    profileUsername: null,
    currentPostId: null,
    authMode: 'login'
  };

  const authRoot = document.getElementById('auth-root');
  const appRoot = document.getElementById('app-root');
  const mainView = document.getElementById('main-view');
  const modalRoot = document.getElementById('modal-root');
  const toastRegion = document.getElementById('toast-region');

  const THEME_COLORS = {
    slate: '#a896ff', ocean: '#79c9e8', violet: '#b89aff', amber: '#e9bd78', crimson: '#f28caa'
  };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function initials(value) {
    const clean = String(value || 'creator').replace(/[^a-z0-9]/gi, '');
    return (clean.slice(0, 2) || 'CH').toUpperCase();
  }

  function dateLabel(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }).format(date);
  }

  function numberLabel(value) {
    return new Intl.NumberFormat().format(Number(value || 0));
  }

  async function api(url, options = {}) {
    const config = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: { ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
    };
    if (options.body !== undefined) config.body = JSON.stringify(options.body);
    const response = await fetch(url, config);
    const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || `Request failed (${response.status}).`);
    return payload;
  }

  
})();