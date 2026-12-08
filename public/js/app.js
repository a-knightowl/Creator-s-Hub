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

  function toast(message, type = 'success') {
    const element = document.createElement('div');
    element.className = `toast${type === 'error' ? ' error' : ''}`;
    element.textContent = message;
    toastRegion.appendChild(element);
    window.setTimeout(() => element.remove(), 3300);
  }

  function showLoading(message = 'Loading...') {
    mainView.innerHTML = `<div class="loading-state"><span class="spinner"></span>${esc(message)}</div>`;
  }

  function applyTheme(theme) {
    document.body.dataset.theme = THEME_COLORS[theme] ? theme : 'slate';
  }

  function updateShell() {
    if (!state.user) return;
    applyTheme(state.user.theme);
    document.getElementById('top-user-button').textContent = initials(state.user.username);
    document.getElementById('sidebar-level').textContent = `Level ${state.user.level}`;
    document.getElementById('sidebar-xp-label').textContent = `${numberLabel(state.user.progression.xpIntoLevel)} / ${numberLabel(state.user.progression.xpNeeded)} XP`;
    document.getElementById('sidebar-xp-percent').textContent = `${state.user.progression.progressPercent}%`;
    document.getElementById('sidebar-xp-bar').style.width = `${state.user.progression.progressPercent}%`;
    document.getElementById('sidebar-next-level').textContent = state.user.progression.xpToNextLevel === 0
      ? 'Next level unlocked' : `${numberLabel(state.user.progression.xpToNextLevel)} XP to your next level`;
    document.getElementById('sidebar-post-limit').textContent = `${state.user.dailyPostLimit} posts`;
    document.querySelectorAll('[data-nav]').forEach((button) => {
      const page = button.dataset.nav;
      button.classList.toggle('active', page === state.page && (page !== 'profile' || !state.profileUsername || state.profileUsername === state.user.username));
    });
    document.getElementById('global-search').value = state.search;
  }

  
})();