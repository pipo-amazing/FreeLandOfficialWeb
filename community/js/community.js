const $ = (selector) => document.querySelector(selector);
const config = window.FREELAND_COMMUNITY_CONFIG || { apiBaseUrl: '', endpoints: {} };
const shell = $('.chat-shell'), roomTree = $('#room-tree'), roomSearch = $('#room-search');
const messagesPane = $('#chat-messages'), composer = $('#message-form'), messageInput = $('#message-input');
const authDialog = $('#auth-dialog'), profileDialog = $('#profile-dialog'), roomDialog = $('#room-dialog');
const authForm = $('#auth-form'), profileForm = $('#profile-form'), roomForm = $('#room-form');
let currentUser = null, authMode = 'login', rooms = [], activeRoom = null, lastMessageId = 0, pollTimer = null, imageUploadBusy = false;
$('[data-current-year]').textContent = new Date().getFullYear();

function apiUrl(path) { return `${(config.apiBaseUrl || '').replace(/\/$/, '')}${path}`; }
async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const response = await fetch(apiUrl(path), { ...options, headers, credentials: 'include' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Request failed (${response.status})`);
  return data;
}
function add(parent, tag, cls, text) { const el = document.createElement(tag); if (cls) el.className = cls; el.textContent = text ?? ''; parent.append(el); return el; }
function date(value) { const d = new Date(value); return Number.isNaN(+d) ? '' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d); }
function setAvatar(node, user, sizeClass = '') {
  node.replaceChildren(); node.className = `${node.className.split(' ')[0]} ${sizeClass}`.trim();
  if (user?.avatarUrl) { const img = document.createElement('img'); img.alt = ''; img.src = apiUrl(user.avatarUrl); img.addEventListener('error', () => { img.remove(); node.textContent = (user?.displayName || user?.author_name || '?').trim().charAt(0).toUpperCase(); }, { once: true }); node.append(img); }
  else node.textContent = (user?.displayName || user?.author_name || '?').trim().charAt(0).toUpperCase();
}
function setCurrentUser(user) {
  currentUser = user;
  const account = $('#account-button'); account.textContent = user ? `@${user.username}` : 'Sign in'; account.classList.toggle('is-signed-in', !!user);
  $('#sidebar-name').textContent = user ? user.displayName : 'Guest'; $('#sidebar-handle').textContent = user ? `@${user.username}` : 'Sign in to chat';
  setAvatar($('#sidebar-avatar'), user, 'mini-avatar');
}
function openAuth(message = '') { paintAuthMode('login'); authDialog.showModal(); $('#auth-error').textContent = message; }
function paintAuthMode(mode) {
  authMode = mode; const registering = mode === 'register';
  $('#auth-title').textContent = registering ? 'Join the community' : 'Welcome back';
  $('#register-fields').hidden = !registering; $('#login-fields').hidden = registering;
  $('#register-fields').querySelectorAll('input').forEach((input) => { input.required = registering; });
  $('#auth-submit').textContent = registering ? 'Create account' : 'Sign in'; $('#auth-form [name=password]').autocomplete = registering ? 'new-password' : 'current-password';
  document.querySelectorAll('[data-auth-mode]').forEach((button) => button.classList.toggle('is-active', button.dataset.authMode === mode)); $('#auth-error').textContent = '';
}
function recentTimestamp(room) { return Date.parse(room.last_activity || room.created_at) || 0; }
function renderRoomTree() {
  const query = roomSearch.value.trim().toLocaleLowerCase(); roomTree.replaceChildren();
  const visible = rooms.filter((room) => !query || `${room.name} ${room.topic} ${room.description}`.toLocaleLowerCase().includes(query));
  const visibleIds = new Set(visible.map((room) => room.id));
  const roots = rooms.filter((room) => room.parent_id == null).filter((room) => !query || visibleIds.has(room.id) || rooms.some((child) => child.parent_id === room.id && visibleIds.has(child.id)));
  roots.sort((a,b) => Math.max(recentTimestamp(b), ...rooms.filter((r)=>r.parent_id===b.id).map(recentTimestamp)) - Math.max(recentTimestamp(a), ...rooms.filter((r)=>r.parent_id===a.id).map(recentTimestamp)));
  if (!roots.length) { add(roomTree, 'p', 'room-empty', query ? 'No rooms match this search.' : 'No rooms yet. Create the first one.'); return; }
  roots.forEach((root) => {
    const group = add(roomTree, 'div', 'room-group'); const top = add(group, 'div', 'room-group-top');
    const button = add(top, 'button', `room-group-button${activeRoom?.id === root.id ? ' is-active' : ''}`); button.type = 'button'; button.setAttribute('aria-label', `Open ${root.name}`);
    add(button, 'span', 'room-topic-mark', root.topic.trim().charAt(0).toUpperCase() || '#'); add(button, 'strong', '', root.name);
    const childRooms = rooms.filter((room) => room.parent_id === root.id && (!query || visibleIds.has(root.id) || visibleIds.has(room.id))).sort((a,b) => recentTimestamp(b)-recentTimestamp(a));
    if (childRooms.length) {
      const toggle = add(top, 'button', 'room-group-toggle'); toggle.type = 'button'; toggle.setAttribute('aria-label', `Collapse ${root.name}`); toggle.addEventListener('click', () => group.classList.toggle('is-collapsed'));
      const childList = add(group, 'div', 'room-children');
      childRooms.forEach((child) => { const roomButton = add(childList, 'button', `room-link${activeRoom?.id === child.id ? ' is-active' : ''}`); roomButton.type = 'button'; add(roomButton, 'span', 'room-hash', '#'); add(roomButton, 'strong', '', child.name); if (child.message_count) add(roomButton, 'span', 'room-activity', String(child.message_count)); roomButton.addEventListener('click', () => selectRoom(child.id)); });
    }
    button.addEventListener('click', () => selectRoom(root.id));
  });
  $('#room-count').textContent = `${rooms.length}`;
}
async function loadRooms() {
  const { items = [] } = await api('/api/chat/rooms'); rooms = items; renderRoomTree();
  const urlRoom = Number(new URLSearchParams(location.search).get('room'));
  const remembered = Number(localStorage.getItem('freeland-active-room'));
  const target = rooms.find((room) => room.id === urlRoom) || rooms.find((room) => room.id === remembered) || rooms.find((room) => room.name === 'General') || rooms[0];
  if (target) await selectRoom(target.id, false);
}
function renderWelcome() {
  messagesPane.replaceChildren();
  if (!activeRoom) return;
  const welcome = add(messagesPane, 'section', 'chat-room-welcome'); add(welcome, 'span', 'welcome-mark', '#');
  add(welcome, 'h3', '', `Welcome to #${activeRoom.name}`);
  add(welcome, 'p', '', activeRoom.description || `This is the start of the ${activeRoom.topic} room.`);
}
function appendMessage(message, scroll = false) {
  const item = add(messagesPane, 'article', 'chat-message');
  const avatar = add(item, 'span', 'chat-avatar'); setAvatar(avatar, { author_name: message.author_name, avatarUrl: message.avatar_mime ? `/api/users/${message.user_id}/avatar` : null });
  const content = add(item, 'div', 'chat-message-content'); const meta = add(content, 'div', 'chat-message-meta'); add(meta, 'strong', '', message.author_name); add(meta, 'time', '', date(message.created_at)); add(content, 'p', '', message.body);
  lastMessageId = Math.max(lastMessageId, Number(message.id)); if (scroll) messagesPane.scrollTop = messagesPane.scrollHeight;
}
async function fetchMessages(initial = false) {
  if (!activeRoom) return;
  const nearBottom = messagesPane.scrollHeight - messagesPane.scrollTop - messagesPane.clientHeight < 100;
  const query = initial ? '?limit=100' : `?after=${lastMessageId}&limit=100`;
  const { items = [] } = await api(`/api/chat/rooms/${activeRoom.id}/messages${query}`);
  if (initial) { lastMessageId = 0; renderWelcome(); }
  items.forEach((item) => appendMessage(item));
  if (nearBottom || initial) messagesPane.scrollTop = messagesPane.scrollHeight;
}
async function selectRoom(id, updateUrl = true) {
  const room = rooms.find((item) => item.id === Number(id)); if (!room) return;
  activeRoom = room; lastMessageId = 0; renderRoomTree();
  $('#active-room-name').textContent = room.name; $('#active-room-topic').textContent = `${room.topic}${room.description ? ` · ${room.description}` : ''}`;
  $('#room-header-status').textContent = room.message_count ? `${room.message_count} messages` : 'New room';
  $('#chat-empty').hidden = true; messagesPane.hidden = false; messageInput.disabled = !currentUser; $('#send-message').disabled = !currentUser; messageInput.placeholder = currentUser ? `Message #${room.name}` : 'Sign in to send a message';
  shell.classList.add('has-active-room'); localStorage.setItem('freeland-active-room', String(room.id));
  if (updateUrl) history.replaceState(null, '', `${location.pathname}?room=${room.id}`);
  clearInterval(pollTimer);
  try { await fetchMessages(true); } catch (error) { messagesPane.replaceChildren(); add(messagesPane, 'p', 'room-empty', `Could not load this room: ${error.message}`); }
  pollTimer = setInterval(() => fetchMessages(false).catch(() => {}), 4000);
  renderRoomTree();
}
$('#room-search').addEventListener('input', renderRoomTree);
$('#room-search').addEventListener('keydown', (event) => { if (event.key === 'Enter') { const first = roomTree.querySelector('.room-link, .room-group-button'); first?.click(); } });
document.addEventListener('keydown', (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); roomSearch.focus(); } });
$('#account-button').addEventListener('click', () => currentUser ? showProfile() : openAuth()); $('#sidebar-profile').addEventListener('click', () => currentUser ? showProfile() : openAuth());
$('#create-room-button').addEventListener('click', () => { if (!currentUser) { openAuth('Sign in to create a room.'); return; } populateParentOptions(); $('#room-error').textContent = ''; roomDialog.showModal(); });
function populateParentOptions() { const select = $('#parent-room'); select.replaceChildren(); const root = document.createElement('option'); root.value = ''; root.textContent = 'Top-level topic room'; select.append(root); rooms.filter((room) => room.parent_id == null).forEach((room) => { const option = document.createElement('option'); option.value = String(room.id); option.textContent = `Subroom of ${room.name}`; select.append(option); }); }
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => $(`#${button.dataset.close}`).close()));
[authDialog, profileDialog, roomDialog].forEach((dialog) => dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }));
document.querySelectorAll('[data-auth-mode]').forEach((button) => button.addEventListener('click', () => paintAuthMode(button.dataset.authMode)));
authForm.addEventListener('submit', async (event) => {
  event.preventDefault(); const registering = authMode === 'register'; const form = new FormData(authForm);
  const payload = registering ? { email: form.get('email'), username: form.get('username'), displayName: form.get('displayName'), password: form.get('password') } : { login: form.get('login'), password: form.get('password') };
  $('#auth-submit').disabled = true; $('#auth-error').textContent = '';
  try { const result = await api(registering ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }); setCurrentUser(result.user); authDialog.close(); authForm.reset(); await selectRoom(activeRoom?.id || rooms[0]?.id); }
  catch (error) { $('#auth-error').textContent = error.message; } finally { $('#auth-submit').disabled = false; }
});
function updateProfileImage() {
  const image = $('#profile-image'); $('#profile-avatar').textContent = currentUser.displayName.trim().charAt(0).toUpperCase();
  if (currentUser.avatarUrl) { image.src = `${apiUrl(currentUser.avatarUrl)}?v=${Date.now()}`; image.classList.add('is-visible'); $('#profile-avatar').classList.add('is-hidden'); }
  else { image.removeAttribute('src'); image.classList.remove('is-visible'); $('#profile-avatar').classList.remove('is-hidden'); }
}
function showProfile() {
  if (!currentUser) return;
  profileForm.elements.displayName.value = currentUser.displayName; profileForm.elements.bio.value = currentUser.bio || '';
  $('#profile-username').textContent = `@${currentUser.username}`; $('#profile-email').textContent = currentUser.email; updateProfileImage();
  $('#profile-error').textContent = ''; $('#image-status').textContent = 'PNG, JPG, or WebP · up to 256 KB after resizing'; if (!profileDialog.open) profileDialog.showModal();
}
profileForm.addEventListener('submit', async (event) => { event.preventDefault(); const submit = profileForm.querySelector('[type=submit]'); submit.disabled = true; try { const result = await api('/api/profile', { method: 'PUT', body: JSON.stringify({ displayName: profileForm.elements.displayName.value, bio: profileForm.elements.bio.value }) }); setCurrentUser(result.user); profileDialog.close(); } catch (error) { $('#profile-error').textContent = error.message; } finally { submit.disabled = false; } });
async function compressImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a PNG, JPEG, or WebP image.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose an image smaller than 15 MB.');
  const bitmap = await createImageBitmap(file); const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  for (const quality of [.86,.72,.58,.44,.32]) { const data = canvas.toDataURL('image/webp', quality); if (data.length < 340000) return data; }
  throw new Error('This image could not be compressed below 256 KB.');
}
$('#profile-image-input').addEventListener('change', async (event) => {
  const file = event.target.files?.[0]; if (!file) return; const status = $('#image-status'); status.textContent = 'Preparing image…'; imageUploadBusy = true;
  try { const dataUrl = await compressImage(file); const result = await api('/api/profile/avatar', { method: 'PUT', body: JSON.stringify({ dataUrl }) }); setCurrentUser(result.user); updateProfileImage(); status.textContent = 'Profile photo updated.'; }
  catch (error) { $('#profile-error').textContent = error.message; status.textContent = 'Choose PNG, JPG, or WebP · maximum 256 KB after resizing'; }
  finally { imageUploadBusy = false; event.target.value = ''; }
});
$('#logout-button').addEventListener('click', async () => { try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); setCurrentUser(null); profileDialog.close(); if (activeRoom) { messageInput.disabled = true; $('#send-message').disabled = true; messageInput.placeholder = 'Sign in to send a message'; } } catch (error) { $('#profile-error').textContent = error.message; } });
roomForm.addEventListener('submit', async (event) => {
  event.preventDefault(); const values = Object.fromEntries(new FormData(roomForm)); const payload = { name: values.name, topic: values.topic, description: values.description, parentId: values.parentId ? Number(values.parentId) : null };
  const submit = roomForm.querySelector('[type=submit]'); submit.disabled = true; $('#room-error').textContent = '';
  try { const room = await api('/api/chat/rooms', { method: 'POST', body: JSON.stringify(payload) }); roomDialog.close(); roomForm.reset(); await loadRooms(); await selectRoom(room.id); }
  catch (error) { $('#room-error').textContent = error.message; } finally { submit.disabled = false; }
});
composer.addEventListener('submit', async (event) => {
  event.preventDefault(); if (!activeRoom) return;
  if (!currentUser) { openAuth('Sign in to send a message.'); return; }
  const body = messageInput.value.trim(); if (!body) return; const send = $('#send-message'); send.disabled = true;
  try { const message = await api(`/api/chat/rooms/${activeRoom.id}/messages`, { method: 'POST', body: JSON.stringify({ body }) }); messageInput.value = ''; messageInput.style.height = '28px'; appendMessage(message, true); await refreshRooms(); }
  catch (error) { $('#room-header-status').textContent = error.message; } finally { send.disabled = !currentUser; }
});
messageInput.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); composer.requestSubmit(); } });
messageInput.addEventListener('input', () => { messageInput.style.height = 'auto'; messageInput.style.height = `${Math.min(messageInput.scrollHeight,160)}px`; });
async function refreshRooms() { try { const { items = [] } = await api('/api/chat/rooms'); rooms = items; renderRoomTree(); } catch {} }
$('#room-header').addEventListener('click', (event) => { if (event.target.closest('.mobile-room-back')) { shell.classList.remove('has-active-room'); clearInterval(pollTimer); } });
async function start() {
  try {
    const health = await api('/api/health'); $('#connection-status').innerHTML = '<span class="status-dot is-online"></span> Community server connected';
    const auth = await api('/api/auth/me'); setCurrentUser(auth.user); await loadRooms();
    if (!rooms.length) { $('#room-header-status').textContent = 'Create the first room'; }
  } catch (error) { $('#connection-status').innerHTML = '<span class="status-dot is-offline"></span> Server offline'; roomTree.replaceChildren(); add(roomTree, 'p', 'room-empty', `The local chat server did not respond. Run “Run FreeLand local server” in VS Code, then refresh. API: ${apiUrl('/api/health')} (${error.message})`); }
}
start();
