const searchInput = document.querySelector('#extension-search');
const cards = [...document.querySelectorAll('.extension-card')];
const categoryButtons = [...document.querySelectorAll('[data-category]')];
const emptyState = document.querySelector('#extension-empty');
const resultCount = document.querySelector('#result-count');
const clearSearch = document.querySelector('#clear-search');
let activeCategory = 'all';

document.querySelector('[data-current-year]').textContent = new Date().getFullYear();

function updateResults() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  let visibleCount = 0;

  cards.forEach((card) => {
    const matchesCategory = activeCategory === 'all' || card.dataset.category === activeCategory;
    const searchable = `${card.querySelector('h3').textContent} ${card.dataset.search} ${card.querySelector('.extension-description').textContent}`.toLocaleLowerCase();
    const matchesQuery = !query || searchable.includes(query);
    const visible = matchesCategory && matchesQuery;
    card.hidden = !visible;
    if (visible) visibleCount += 1;
  });

  emptyState.hidden = visibleCount !== 0;
  resultCount.textContent = `${visibleCount} ${visibleCount === 1 ? 'extension' : 'extensions'}`;
}

searchInput.addEventListener('input', updateResults);
categoryButtons.forEach((button) => button.addEventListener('click', () => {
  activeCategory = button.dataset.category;
  categoryButtons.forEach((item) => {
    const selected = item === button;
    item.classList.toggle('is-active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  updateResults();
}));
clearSearch.addEventListener('click', () => {
  searchInput.value = '';
  activeCategory = 'all';
  categoryButtons.forEach((button) => {
    const selected = button.dataset.category === 'all';
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  updateResults();
  searchInput.focus();
});
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchInput.focus();
  }
});
updateResults();
