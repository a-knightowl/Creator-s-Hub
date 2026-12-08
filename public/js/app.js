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

  function showAuth(mode = 'login') {
    state.authMode = mode;
    appRoot.hidden = true;
    authRoot.hidden = false;
    const isRegister = mode === 'register';
    authRoot.innerHTML = `
      <div class="auth-layout">
        <section class="auth-copy">
          <a class="brand" href="#"><span class="brand-mark">ch<span>.</span></span><span class="brand-name">creator's <b>hub</b></span></a>
          <div class="auth-eyebrow">A HOME FOR WHAT YOU CREATE</div>
          <h1>Ideas grow<br>when they're <span>shared.</span></h1>
          <p>A community for stories, tutorials, experiments, and the people who make them. Publish your work, support other creators, and level up as you go.</p>
          <div class="auth-feature-list">
            <div class="auth-feature"><span class="auth-feature-icon">✎</span><span>Publish your own work and build a body of ideas.</span></div>
            <div class="auth-feature"><span class="auth-feature-icon">✦</span><span>Earn XP, unlock badges, and customize your profile.</span></div>
            <div class="auth-feature"><span class="auth-feature-icon">♜</span><span>Find creators and climb the community leaderboard.</span></div>
          </div>
        </section>
        <section class="auth-card">
          <h2>${isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <p>${isRegister ? 'Start sharing what you have been working on.' : 'Pick up where your next great idea begins.'}</p>
          <form id="auth-form" class="form-grid" novalidate>
            ${isRegister ? `<div class="form-field"><label for="auth-username">Username</label><input id="auth-username" name="username" required minlength="3" maxlength="20" autocomplete="username" placeholder="e.g. pixelmaker"><small>3–20 characters. Letters, numbers, and underscores only.</small></div>` : ''}
            <div class="form-field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="you@example.com"></div>
            <div class="form-field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" required minlength="8" maxlength="72" autocomplete="${isRegister ? 'new-password' : 'current-password'}" placeholder="${isRegister ? 'At least 8 characters' : 'Your password'}"></div>
            <div class="form-error" id="auth-error"></div>
            <button class="button button-primary button-wide" type="submit">${isRegister ? 'Create account' : 'Log in'} <span>↗</span></button>
          </form>
          <div class="auth-switch-line">${isRegister ? 'Already part of the Hub?' : 'New to Creator’s Hub?'} <button class="text-button" type="button" data-auth-switch="${isRegister ? 'login' : 'register'}">${isRegister ? 'Log in' : 'Create an account'}</button></div>
          <div class="auth-legal">By continuing, you agree to use the Hub respectfully and share content you have the right to publish.</div>
        </section>
      </div>`;
  }

  async function boot() {
    try {
      const payload = await api('/api/auth/me');
      state.user = payload.user;
      authRoot.hidden = true;
      appRoot.hidden = false;
      updateShell();
      await renderPage();
    } catch (_) {
      state.user = null;
      showAuth('login');
    }
  }

  async function refreshMe() {
    const payload = await api('/api/auth/me');
    state.user = payload.user;
    updateShell();
  }

  async function renderPage() {
    if (!state.user) return showAuth();
    updateShell();
    if (state.page === 'feed' || state.page === 'explore') return renderFeed();
    if (state.page === 'bookmarks') return renderBookmarks();
    if (state.page === 'leaderboard') return renderLeaderboard();
    if (state.page === 'profile') return renderProfile(state.profileUsername || state.user.username);
    if (state.page === 'achievements') return renderAchievementPage();
    return renderFeed();
  }

  function navigate(page, username = null) {
    state.page = page;
    state.profileUsername = page === 'profile' ? (username || state.user.username) : null;
    if (page === 'explore') state.sort = 'popular';
    if (page === 'feed') state.sort = 'latest';
    state.category = 'All';
    state.search = page === 'feed' || page === 'explore' ? state.search : '';
    renderPage().catch((error) => toast(error.message, 'error'));
    if (window.innerWidth < 820) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function emptyState(title, description, action = '') {
    return `<div class="empty-state"><div class="empty-symbol">✧</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${action}</div>`;
  }

  function postCard(post) {
    const author = post.author || {};
    const username = author.username || 'unknown_creator';
    const ownPost = state.user && String(author._id || author.id || '') === state.user.id;
    const adminFeature = state.user?.role === 'admin'
      ? `<button class="admin-feature" data-feature-post="${esc(post._id)}" data-featured="${post.isFeatured ? 'true' : 'false'}">${post.isFeatured ? 'Unfeature' : 'Feature'}</button>` : '';
    return `
      <article class="post-card" data-card-id="${esc(post._id)}">
        <div class="post-topline">
          <div class="author-line">
            <span class="avatar">${esc(initials(username))}</span>
            <span class="author-meta"><button class="author-name" data-profile="${esc(username)}">@${esc(username)}</button><span class="author-level">LV ${esc(author.level || 1)}</span></span>
          </div>
          <span class="post-date">${esc(dateLabel(post.createdAt))}</span>
        </div>
        <div class="post-badges" style="margin-top:10px">
          <span class="category-pill">${esc(post.category)}</span>
          ${post.isFeatured ? '<span class="featured-pill">★ Featured</span>' : ''}
        </div>
        <button class="post-title" data-open-post="${esc(post._id)}">${esc(post.title)}</button>
        <p class="post-excerpt">${esc(post.content)}</p>
        <div class="post-actions">
          <button class="post-action${post.likedByMe ? ' liked' : ''}" data-like="${esc(post._id)}" data-liked="${post.likedByMe ? 'true' : 'false'}" ${ownPost ? 'disabled title="You cannot like your own post"' : ''}><span class="action-icon">${post.likedByMe ? '♥' : '♡'}</span>${numberLabel(post.likeCount)}</button>
          <button class="post-action" data-open-post="${esc(post._id)}"><span class="action-icon">↳</span>${numberLabel(post.commentCount)}</button>
          <button class="post-action${post.bookmarkedByMe ? ' bookmarked' : ''}" data-bookmark="${esc(post._id)}" data-bookmarked="${post.bookmarkedByMe ? 'true' : 'false'}" ${ownPost ? 'disabled title="You cannot bookmark your own post"' : ''}><span class="action-icon">${post.bookmarkedByMe ? '▣' : '▱'}</span>${numberLabel(post.bookmarkCount)}</button>
          ${adminFeature}
          <button class="post-action post-action-open" data-open-post="${esc(post._id)}">Read discussion ↗</button>
        </div>
      </article>`;
  }

  function feedHeading() {
    if (state.page === 'explore') {
      return `<div class="page-heading"><div><div class="heading-kicker">FIND YOUR NEXT INSPIRATION</div><h1>Explore the Hub</h1><p>Discover work, perspectives, and ideas from the community.</p></div><button class="button button-primary button-small" data-create-post>＋ Create post</button></div>`;
    }
    return `<div class="page-heading"><div><div class="heading-kicker">YOUR CREATIVE CORNER</div><h1>Home feed<span style="color:var(--accent)">.</span></h1><p>Fresh thoughts from people making things worth sharing.</p></div><button class="button button-primary button-small" data-create-post>＋ Create post</button></div>`;
  }

    async function renderFeed() {
    showLoading('Gathering the latest creations...');
    const params = new URLSearchParams();
    if (state.search) params.set('search', state.search);
    if (state.category !== 'All') params.set('category', state.category);
    params.set('sort', state.sort);
    const payload = await api(`/api/posts?${params.toString()}`);
    const posts = payload.posts || [];
    const featured = state.page === 'feed' && state.sort === 'latest' && state.category === 'All' && !state.search
      ? posts.filter((post) => post.isFeatured) : [];
    const featuredIds = new Set(featured.map((post) => String(post._id)));
    const regular = posts.filter((post) => !featuredIds.has(String(post._id)));
    const categories = ['All', 'Articles', 'Stories', 'Tutorials', 'Ideas'];

    mainView.innerHTML = `
      ${feedHeading()}
      <div class="feed-toolbar">
        ${categories.map((category) => `<button class="filter-chip${state.category === category ? ' active' : ''}" data-category="${esc(category)}">${esc(category)}</button>`).join('')}
        <select id="feed-sort" class="sort-select" aria-label="Sort posts"><option value="latest" ${state.sort === 'latest' ? 'selected' : ''}>Latest</option><option value="popular" ${state.sort === 'popular' ? 'selected' : ''}>Popular</option><option value="featured" ${state.sort === 'featured' ? 'selected' : ''}>Featured first</option></select>
      </div>
      ${state.search ? `<div class="feed-label">SEARCH RESULTS FOR “${esc(state.search)}”</div>` : ''}
      ${featured.length ? `<div class="feed-label"><span class="label-star">★</span> SELECTED BY THE HUB</div><div class="post-list">${featured.map(postCard).join('')}</div>` : ''}
      ${featured.length && regular.length ? '<div class="feed-label">MORE FROM THE COMMUNITY</div>' : ''}
      <div class="post-list">${regular.map(postCard).join('')}</div>
      ${!posts.length ? emptyState(state.search ? 'No matches found' : 'The feed is waiting for its first spark', state.search ? 'Try a different search term or change the category filter.' : 'Be the first to publish something. Share an idea, a tutorial, or a story with the community.', '<button class="button button-primary button-small" data-create-post>Publish your first post</button>') : ''}
    `;
  }

  async function renderBookmarks() {
    showLoading('Opening your saved posts...');
    const payload = await api('/api/bookmarks');
    const posts = payload.posts || [];
    mainView.innerHTML = `
      <div class="page-heading"><div><div class="heading-kicker">KEEP THE GOOD ONES CLOSE</div><h1>Bookmarks<span style="color:var(--accent)">.</span></h1><p>Posts you saved to come back to later.</p></div></div>
      <div class="post-list">${posts.map(postCard).join('')}</div>
      ${!posts.length ? emptyState('Nothing saved yet', 'Bookmark posts you want to revisit. They will be waiting here when you need them.', '<button class="button button-secondary button-small" data-nav="explore">Explore posts</button>') : ''}
    `;
  }

  async function renderLeaderboard() {
    showLoading('Loading the leaderboard...');
    const payload = await api('/api/users/leaderboard');
    const users = payload.users || [];
    mainView.innerHTML = `
      <section class="leaderboard-hero"><div class="heading-kicker">CONSISTENCY BUILDS REPUTATION</div><h1>The Creator Rankings</h1><p>Top contributors, ranked by the XP they have earned across the Hub.</p></section>
      <div class="leaderboard-list">
        ${users.map((user, index) => `
          <div class="leaderboard-row">
            <div class="rank-number${index < 3 ? ' top-rank' : ''}">${index === 0 ? '♛' : String(index + 1).padStart(2, '0')}</div>
            <div class="leader-user"><span class="avatar">${esc(initials(user.username))}</span><span><b><button class="author-name" data-profile="${esc(user.username)}">@${esc(user.username)}</button>${user.id === state.user.id ? ' <span style="color:var(--accent)">(you)</span>' : ''}</b><small>${numberLabel(user.stats?.postsPublished)} posts · ${numberLabel(user.stats?.likesReceived)} likes received</small></span></div>
            <span class="leader-level">LV ${esc(user.level)}</span>
            <span class="leader-xp">${numberLabel(user.xp)} XP</span>
          </div>`).join('')}
      </div>
      ${!users.length ? emptyState('No rankings yet', 'Publish and engage to become one of the first creators on the board.') : ''}
    `;
  }

  function xpCard(user) {
    const progress = user.progression;
    return `<div class="profile-progress-card"><div><div class="profile-progress-title">Level ${esc(user.level)} · ${numberLabel(user.xp)} total XP</div><div class="profile-progress-sub">${progress.xpToNextLevel ? `${numberLabel(progress.xpToNextLevel)} XP until Level ${user.level + 1}` : 'Next level unlocked'}</div></div><div class="profile-progress-xp">${progress.progressPercent}%</div><div class="progress-track"><span style="width:${progress.progressPercent}%"></span></div></div>`;
  }

  function achievementCard(achievement, unlocked) {
    return `<div class="achievement-card${unlocked ? '' : ' locked'}"><span class="achievement-icon">${esc(achievement.icon || '✦')}</span><span><b>${esc(achievement.title)}</b><small>${esc(unlocked ? achievement.description : achievement.requirement)}</small></span></div>`;
  }

  async function renderProfile(username) {
    showLoading('Opening creator profile...');
    const payload = await api(`/api/users/${encodeURIComponent(username)}`);
    const user = payload.user;
    const posts = payload.posts || [];
    const allAchievements = await api('/api/achievements');
    const achievements = allAchievements.achievements || [];
    const unlocked = new Set(user.achievements || []);
    const ownProfile = user.id === state.user.id;
    const themeCards = (user.unlockedThemes || []).map((item) => `
      <button class="theme-option${user.theme === item.theme ? ' selected' : ''}" data-theme-choice="${esc(item.theme)}"><span class="theme-dot" style="--theme-color:${THEME_COLORS[item.theme]}"></span>${esc(item.label)}${user.theme === item.theme ? ' ✓' : ''}</button>`).join('');

    mainView.innerHTML = `
      <div class="page-heading"><div><div class="heading-kicker">A CREATOR IN THE COMMUNITY</div><h1>${ownProfile ? 'Your profile' : 'Creator profile'}<span style="color:var(--accent)">.</span></h1></div></div>
      <section class="profile-hero">
        <div class="profile-main">
          <div class="profile-avatar">${esc(initials(user.username))}</div>
          <div><h2 class="profile-name">${esc(user.username)}</h2><div class="profile-handle">@${esc(user.username)} · Level ${esc(user.level)}${user.role === 'admin' ? ' · Hub admin' : ''}</div></div>
          ${ownProfile ? `<div class="profile-actions"><button class="button button-secondary button-small" data-edit-profile>Edit profile</button><button class="button button-primary button-small" data-create-post>＋ Publish</button></div>` : ''}
        </div>
        <p class="profile-bio">${esc(user.bio || (ownProfile ? 'Add a short bio so people know what you create.' : 'This creator has not written a bio yet.'))}</p>
        <div class="profile-meta-row"><span><b>${numberLabel(user.stats.postsPublished)}</b> posts</span><span><b>${numberLabel(user.stats.likesReceived)}</b> likes received</span><span><b>${numberLabel(user.stats.commentsWritten)}</b> comments written</span><span><b>${numberLabel(user.stats.bookmarksReceived)}</b> bookmarks received</span><span><b>${numberLabel(user.stats.featuredPosts)}</b> featured</span></div>
      </section>
      ${xpCard(user)}
      <div class="profile-section-heading"><h2>Achievements & badges</h2><button class="text-button" data-nav="achievements">View all ↗</button></div>
      <div class="achievement-grid">${achievements.map((achievement) => achievementCard(achievement, unlocked.has(achievement.key))).join('')}</div>
      ${ownProfile ? `<div class="profile-section-heading"><h2>Profile customization</h2><span>UNLOCK MORE AS YOU LEVEL UP</span></div><div class="theme-picker">${themeCards}${['ocean','violet','amber','crimson'].filter((theme) => !(user.unlockedThemes || []).some((item) => item.theme === theme)).map((theme) => `<button class="theme-option" disabled><span class="theme-dot" style="--theme-color:${THEME_COLORS[theme]}"></span>Level ${({ocean:2,violet:3,amber:5,crimson:10})[theme]} · Locked</button>`).join('')}</div><p class="muted-tiny">Profile themes unlock at Levels 2, 3, 5, and 10. Higher levels also increase your daily publishing limit.</p>` : ''}
      <div class="profile-section-heading"><h2>${ownProfile ? 'Your published work' : `${esc(user.username)}’s published work`}</h2><span>${posts.length} RECENT POSTS</span></div>
      <div class="post-list">${posts.map(postCard).join('')}</div>
      ${!posts.length ? emptyState('No posts published yet', ownProfile ? 'Your first post is the start of your creator journey.' : 'This creator has not shared anything yet.', ownProfile ? '<button class="button button-primary button-small" data-create-post>Publish a post</button>' : '') : ''}
    `;
  }

  async function renderAchievementPage() {
    showLoading('Checking your milestones...');
    const payload = await api('/api/achievements');
    const achievements = payload.achievements || [];
    const unlocked = new Set(state.user.achievements || []);
    mainView.innerHTML = `
      <div class="page-heading"><div><div class="heading-kicker">SMALL WINS ADD UP</div><h1>Achievements<span style="color:var(--accent)">.</span></h1><p>Milestones earned by creating, contributing, and getting noticed.</p></div></div>
      ${xpCard(state.user)}
      <div class="achievement-page-grid">${achievements.map((item) => achievementCard(item, unlocked.has(item.key))).join('')}</div>
    `;
  }

  function showModal(content, wide = false) {
    modalRoot.hidden = false;
    modalRoot.innerHTML = `<section class="modal-panel${wide ? ' modal-wide' : ''}" role="dialog" aria-modal="true">${content}</section>`;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
    state.currentPostId = null;
  }

  function modalHeader(title) {
    return `<div class="modal-header"><h2>${esc(title)}</h2><button class="modal-close" type="button" data-close-modal aria-label="Close">×</button></div>`;
  }

  async function openPost(postId) {
    state.currentPostId = postId;
    showModal(`${modalHeader('Post & discussion')}<div class="modal-body"><div class="loading-state"><span class="spinner"></span>Loading post...</div></div>`, true);
    try {
      const payload = await api(`/api/posts/${encodeURIComponent(postId)}`);
      if (state.currentPostId !== postId) return;
      const post = payload.post;
      const author = post.author || {};
      const ownPost = String(author._id || '') === state.user.id;
      const canManage = ownPost || state.user.role === 'admin';
      const comments = payload.comments || [];
      const commentMarkup = comments.map((comment) => {
        const canDelete = String(comment.author?._id || '') === state.user.id || ownPost || state.user.role === 'admin';
        return `<div class="comment-item"><span class="avatar">${esc(initials(comment.author?.username))}</span><div class="comment-content"><div class="comment-head"><button class="author-name" data-profile="${esc(comment.author?.username || '')}">@${esc(comment.author?.username || 'creator')}</button><small>LV ${esc(comment.author?.level || 1)} · ${esc(dateLabel(comment.createdAt))}</small>${canDelete ? `<button class="comment-delete" data-delete-comment="${esc(comment._id)}" data-post-id="${esc(post._id)}">Delete</button>` : ''}</div><p class="comment-text">${esc(comment.content)}</p></div></div>`;
      }).join('');
      modalRoot.innerHTML = `
        <section class="modal-panel modal-wide" role="dialog" aria-modal="true">
          ${modalHeader('Post & discussion')}
          <div class="modal-body">
            <div class="post-detail-top"><div class="author-line"><span class="avatar">${esc(initials(author.username))}</span><span class="author-meta"><button class="author-name" data-profile="${esc(author.username || '')}">@${esc(author.username || 'creator')}</button><span class="author-level">LV ${esc(author.level || 1)}</span></span></div><span class="post-date">${esc(dateLabel(post.createdAt))}</span></div>
            <div class="post-badges" style="margin-top:13px"><span class="category-pill">${esc(post.category)}</span>${post.isFeatured ? '<span class="featured-pill">★ Featured</span>' : ''}</div>
            <h1 class="post-detail-title">${esc(post.title)}</h1>
            <div class="post-detail-content">${esc(post.content)}</div>
            <div class="post-detail-actions">
              <button class="post-action${post.likedByMe ? ' liked' : ''}" data-like="${esc(post._id)}" data-liked="${post.likedByMe ? 'true' : 'false'}" ${ownPost ? 'disabled' : ''}><span class="action-icon">${post.likedByMe ? '♥' : '♡'}</span>${numberLabel(post.likeCount)} likes</button>
              <span class="post-action"><span class="action-icon">↳</span>${numberLabel(post.commentCount)} comments</span>
              <button class="post-action${post.bookmarkedByMe ? ' bookmarked' : ''}" data-bookmark="${esc(post._id)}" data-bookmarked="${post.bookmarkedByMe ? 'true' : 'false'}" ${ownPost ? 'disabled' : ''}><span class="action-icon">${post.bookmarkedByMe ? '▣' : '▱'}</span>${numberLabel(post.bookmarkCount)} saves</button>
              ${canManage ? `<button class="post-action" data-edit-post="${esc(post._id)}">Edit post</button><button class="post-action" data-delete-post="${esc(post._id)}" style="color:#df8d9b">Delete</button>` : ''}
              ${state.user.role === 'admin' ? `<button class="post-action" data-feature-post="${esc(post._id)}" data-featured="${post.isFeatured ? 'true' : 'false'}" style="color:var(--gold)">${post.isFeatured ? 'Remove feature' : 'Feature post'}</button>` : ''}
            </div>
            <h3 class="comments-heading">Discussion (${comments.length})</h3>
            <div class="comment-list">${commentMarkup || '<p class="muted" style="font-size:10px">No comments yet. Start a thoughtful conversation.</p>'}</div>
            ${!ownPost ? `<form id="comment-form" class="comment-form"><textarea name="content" required maxlength="1000" placeholder="Write a comment..." aria-label="Write a comment"></textarea><button class="button button-primary button-small" type="submit">Comment · +2 XP</button></form>` : '<p class="muted-tiny" style="margin-top:14px">You cannot comment on your own post.</p>'}
          </div>
        </section>`;
    } catch (error) {
      if (state.currentPostId === postId) modalRoot.innerHTML = `${modalHeader('Post unavailable')}<div class="modal-body">${emptyState('Could not open this post', error.message)}</div>`;
    }
  }

  async function openPostEditor(postId = null) {
    let post = null;
    if (postId) {
      try { post = (await api(`/api/posts/${encodeURIComponent(postId)}`)).post; }
      catch (error) { toast(error.message, 'error'); return; }
    }
    showModal(`
      ${modalHeader(post ? 'Edit your post' : 'Create something new')}
      <div class="modal-body">
        <form id="post-form" class="form-grid">
          <div class="form-field"><label for="post-title">Title</label><input id="post-title" name="title" required minlength="3" maxlength="120" value="${esc(post?.title || '')}" placeholder="Give your idea a clear title"></div>
          <div class="form-field"><label for="post-category">Category</label><select id="post-category" name="category" required>${['Articles','Stories','Tutorials','Ideas'].map((category) => `<option value="${category}" ${post?.category === category ? 'selected' : ''}>${category}</option>`).join('')}</select></div>
          <div class="form-field"><label for="post-content">Your content</label><textarea id="post-content" name="content" required minlength="20" maxlength="12000" placeholder="Start writing. Share something useful, interesting, or worth thinking about...">${esc(post?.content || '')}</textarea><small>20–12,000 characters. Keep it original and respectful.</small></div>
          <div class="form-footer"><div id="post-error" class="form-error"></div><button class="button button-primary button-small" type="submit">${post ? 'Save changes' : 'Publish · +20 XP'} ↗</button></div>
        </form>
      </div>`, true);
    const form = document.getElementById('post-form');
    form.dataset.postId = postId || '';
  }

  function openProfileEditor() {
    showModal(`
      ${modalHeader('Edit your profile')}
      <div class="modal-body">
        <form id="profile-form" class="form-grid">
          <div class="form-field"><label for="profile-username">Username</label><input id="profile-username" name="username" required minlength="3" maxlength="20" pattern="[a-zA-Z0-9_]+" value="${esc(state.user.username)}"><small>3–20 characters. Letters, numbers, and underscores only. Changing your username changes your profile URL.</small></div>
          <div class="form-field"><label for="profile-bio">Bio</label><textarea id="profile-bio" name="bio" maxlength="180" style="min-height:105px" placeholder="What do you create?">${esc(state.user.bio || '')}</textarea><small>Up to 180 characters.</small></div>
          <div class="form-footer"><div id="profile-error" class="form-error"></div><button class="button button-primary button-small" type="submit">Save profile</button></div>
        </form>
      </div>`);
  }

  async function handleClick(event) {
    const target = event.target.closest('button, a');
    if (!target) return;

    if (target.dataset.authSwitch) {
      showAuth(target.dataset.authSwitch);
      return;
    }
    if (target.dataset.nav) {
      event.preventDefault();
      navigate(target.dataset.nav);
      return;
    }
    if (target.dataset.profile) {
      navigate('profile', target.dataset.profile);
      closeModal();
      return;
    }
    if (target.hasAttribute('data-create-post')) {
      await openPostEditor();
      return;
    }
    if (target.hasAttribute('data-close-modal')) {
      closeModal();
      return;
    }
    if (target.dataset.openPost) {
      await openPost(target.dataset.openPost);
      return;
    }
    if (target.dataset.like) {
      const postId = target.dataset.like;
      const liked = target.dataset.liked === 'true';
      try {
        const result = await api(`/api/posts/${postId}/like`, { method: liked ? 'DELETE' : 'PUT' });
        toast(liked ? 'Like removed.' : result.message || 'You liked this post.');
        if (state.currentPostId === postId) await openPost(postId); else await renderPage();
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.dataset.bookmark) {
      const postId = target.dataset.bookmark;
      const bookmarked = target.dataset.bookmarked === 'true';
      try {
        const result = await api(`/api/posts/${postId}/bookmark`, { method: bookmarked ? 'DELETE' : 'PUT' });
        toast(result.message || (bookmarked ? 'Bookmark removed.' : 'Saved.'));
        if (state.currentPostId === postId) await openPost(postId); else await renderPage();
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.dataset.editPost) {
      await openPostEditor(target.dataset.editPost);
      return;
    }
    if (target.dataset.deletePost) {
      const postId = target.dataset.deletePost;
      if (!window.confirm('Delete this post? Its likes, bookmarks, comments, and the XP tied to those interactions will also be removed.')) return;
      try {
        await api(`/api/posts/${postId}`, { method: 'DELETE' });
        closeModal();
        await refreshMe();
        await renderPage();
        toast('Post deleted. Related interaction XP was reversed.');
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.dataset.featurePost) {
      const postId = target.dataset.featurePost;
      const featured = target.dataset.featured === 'true';
      try {
        const result = await api(`/api/admin/posts/${postId}/feature`, { method: 'POST', body: { featured: !featured } });
        await refreshMe();
        if (state.currentPostId === postId) await openPost(postId); else await renderPage();
        toast(result.message + (!featured ? ' The creator receives 30 XP the first time a post is featured.' : ''));
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.dataset.deleteComment) {
      const commentId = target.dataset.deleteComment;
      const postId = target.dataset.postId;
      try {
        await api(`/api/comments/${commentId}`, { method: 'DELETE' });
        toast('Comment deleted. Related XP was reversed.');
        await refreshMe();
        await openPost(postId);
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.hasAttribute('data-edit-profile')) {
      openProfileEditor();
      return;
    }
    if (target.dataset.themeChoice) {
      try {
        const payload = await api('/api/users/me', { method: 'PATCH', body: { theme: target.dataset.themeChoice } });
        state.user = payload.user;
        updateShell();
        await renderProfile(state.user.username);
        toast('Profile theme updated.');
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    if (target.dataset.category) {
      state.category = target.dataset.category;
      await renderFeed();
      return;
    }
    if (target.hasAttribute('data-logout')) {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) { /* local sign-out still proceeds */ }
      state.user = null;
      closeModal();
      showAuth('login');
    }
  }

  async function handleSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();

    if (form.id === 'auth-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      const mode = state.authMode;
      const errorBox = document.getElementById('auth-error');
      errorBox.textContent = '';
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const payload = await api(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: data });
        state.user = payload.user;
        state.page = 'feed';
        state.search = '';
        state.category = 'All';
        authRoot.hidden = true;
        appRoot.hidden = false;
        updateShell();
        await renderPage();
        toast(mode === 'register' ? 'Welcome to Creator’s Hub. Your journey starts now.' : 'Welcome back.');
      } catch (error) {
        errorBox.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
      return;
    }

    if (form.id === 'post-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      const postId = form.dataset.postId;
      const errorBox = document.getElementById('post-error');
      errorBox.textContent = '';
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const payload = await api(postId ? `/api/posts/${postId}` : '/api/posts', { method: postId ? 'PATCH' : 'POST', body: data });
        closeModal();
        await refreshMe();
        await renderPage();
        toast(payload.message || (postId ? 'Post updated.' : 'Published. You earned 20 XP.'));
      } catch (error) {
        errorBox.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
      return;
    }

    if (form.id === 'profile-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      const errorBox = document.getElementById('profile-error');
      errorBox.textContent = '';
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const payload = await api('/api/users/me', { method: 'PATCH', body: data });
        state.user = payload.user;
        closeModal();
        updateShell();
        await renderProfile(state.user.username);
        toast('Profile updated.');
      } catch (error) {
        errorBox.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
      return;
    }

    if (form.id === 'comment-form') {
      const data = Object.fromEntries(new FormData(form).entries());
      const postId = state.currentPostId;
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const payload = await api(`/api/posts/${postId}/comments`, { method: 'POST', body: data });
        await refreshMe();
        await openPost(postId);
        toast(payload.message || 'Comment posted.');
      } catch (error) { toast(error.message, 'error'); }
      finally { submit.disabled = false; }
      return;
    }
  }

  document.addEventListener('click', (event) => {
    handleClick(event).catch((error) => toast(error.message, 'error'));
  });
  document.addEventListener('submit', (event) => {
    handleSubmit(event).catch((error) => toast(error.message, 'error'));
  });
  document.addEventListener('change', async (event) => {
    if (event.target.id === 'feed-sort') {
      state.sort = event.target.value;
      await renderFeed();
    }
  });

  document.getElementById('search-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    state.search = document.getElementById('global-search').value.trim();
    state.page = 'feed';
    state.profileUsername = null;
    state.category = 'All';
    state.sort = 'latest';
    await renderPage();
  });

  modalRoot.addEventListener('click', (event) => {
    if (event.target === modalRoot) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modalRoot.hidden) closeModal();
  });

  boot();
})();