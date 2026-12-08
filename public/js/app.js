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
})();