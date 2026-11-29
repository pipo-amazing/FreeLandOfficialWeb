const $ = (selector) => document.querySelector(selector);
$('[data-current-year]').textContent = new Date().getFullYear();
const player = $('#tutorial-video'), placeholder = $('#player-placeholder');
const seasonSelect = $('#season-select'), episodeSelect = $('#episode-select');
const episodesBySeason = [];
let flatEpisodes = [], currentIndex = -1;

function status(text) { $('#player-status').textContent = text; }
function updateSelection() {
  const item = flatEpisodes[currentIndex];
  document.querySelectorAll('.episode-option').forEach((option) => option.setAttribute('aria-current', String(Number(option.dataset.index) === currentIndex)));
  $('#previous-button').disabled = currentIndex <= 0;
  $('#next-button').disabled = currentIndex < 0 || currentIndex >= flatEpisodes.length - 1;
  $('#play-button').disabled = currentIndex < 0;
  if (!item) return;
  $('#current-episode').textContent = item.episode.name || `Episode ${item.episodeNumber}`;
  $('#lesson-report').textContent = item.episode.name || `Episode ${item.episodeNumber}`;
  $('#episode-report').textContent = item.season.S || `Season ${item.seasonIndex + 1}`;
  $('#lesson-position').textContent = `EP ${item.episodeNumber} · ${item.season.S || `Season ${item.seasonIndex + 1}`} · ${currentIndex + 1} of ${flatEpisodes.length}`;
  $('#episode-count').textContent = `${currentIndex + 1} / ${flatEpisodes.length} EP`;
  seasonSelect.value = String(item.seasonIndex); episodeSelect.value = String(currentIndex);
}
function setEpisode(index, autoplay = false) {
  if (index < 0 || index >= flatEpisodes.length) return;
  currentIndex = index; const item = flatEpisodes[index];
  player.pause(); player.src = item.episode.vdo; player.poster = item.episode.thumble || '';
  player.hidden = false; placeholder.hidden = true; player.load(); updateSelection();
  status(`EP ${item.episodeNumber} of ${flatEpisodes.length} · ${item.episode.name || `Episode ${item.episodeNumber}`}`);
  if (autoplay) player.play().catch(() => status('Press Play to start this episode.'));
}
function populateEpisodes(seasonIndex) {
  episodeSelect.replaceChildren();
  const indices = flatEpisodes.map((item, index) => ({item,index})).filter(({item}) => item.seasonIndex === Number(seasonIndex));
  if (!indices.length) { const option = document.createElement('option'); option.textContent = 'No episodes'; episodeSelect.append(option); episodeSelect.disabled = true; return; }
  indices.forEach(({item,index}) => { const option = document.createElement('option'); option.value = String(index); option.textContent = item.episode.name || `Episode ${item.episodeNumber}`; episodeSelect.append(option); });
  episodeSelect.disabled = false;
}
function renderLibrary(seasons) {
  episodesBySeason.splice(0, episodesBySeason.length, ...seasons);
  flatEpisodes = [];
  seasons.forEach((season, seasonIndex) => (Array.isArray(season.EP) ? season.EP : []).forEach((episode, localIndex) => {
    if (episode && typeof episode.vdo === 'string' && episode.vdo.trim()) flatEpisodes.push({season,seasonIndex,episode,episodeNumber:localIndex+1});
  }));
  seasonSelect.replaceChildren();
  seasons.forEach((season,index) => { const option=document.createElement('option'); option.value=String(index); option.textContent=season.S || `Season ${index+1}`; seasonSelect.append(option); });
  seasonSelect.disabled = !seasons.length; episodeSelect.disabled = !flatEpisodes.length;
  $('#episode-count').textContent = `${flatEpisodes.length} EP`;
  if (!seasons.length || !flatEpisodes.length) { status('No episodes yet. Add videos to vdoList.json when they are ready.'); $('#lesson-report').textContent='Tutorials coming soon'; $('#episode-report').textContent='Add season and episode entries to vdoList.json.'; return; }
  populateEpisodes(0); setEpisode(0);
}
seasonSelect.addEventListener('change', () => { populateEpisodes(seasonSelect.value); const first = flatEpisodes.findIndex((item) => item.seasonIndex === Number(seasonSelect.value)); if (first >= 0) setEpisode(first); });
episodeSelect.addEventListener('change', () => setEpisode(Number(episodeSelect.value)));
$('#previous-button').addEventListener('click', () => setEpisode(currentIndex - 1, true));
$('#next-button').addEventListener('click', () => setEpisode(currentIndex + 1, true));
$('#play-button').addEventListener('click', () => player.paused ? player.play().catch(() => {}) : player.pause());
player.addEventListener('play', () => { $('#play-button').querySelector('.play-symbol').textContent='Ⅱ'; $('#play-button').lastElementChild.textContent='Pause'; });
player.addEventListener('pause', () => { $('#play-button').querySelector('.play-symbol').textContent='▶'; $('#play-button').lastElementChild.textContent='Play'; });
player.addEventListener('ended', () => status('Episode complete. Choose Next episode to continue.'));
$('#playback-speed').addEventListener('change', (event) => { player.playbackRate = Number(event.target.value); status(`${event.target.value}× playback speed`); });
async function loadTutorials() {
  try { const response = await fetch('vdoList.json',{cache:'no-store'}); if (!response.ok) throw new Error(`HTTP ${response.status}`); const data=await response.json(); if (!Array.isArray(data)) throw new Error('Expected a JSON array'); renderLibrary(data); }
  catch (error) { console.error('Unable to load vdoList.json:',error); $('#episode-count').textContent='—'; status('Could not load vdoList.json. Serve this page over HTTP and check that the JSON is valid.'); }
}
loadTutorials();
