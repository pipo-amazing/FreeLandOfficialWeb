const themeButton = document.querySelector('[data-theme-toggle]');
const root = document.documentElement;

function setTheme(theme) {
  const dark = theme === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem('freeland-theme', dark ? 'dark' : 'light'); } catch {}
  if (themeButton) {
    themeButton.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    const icon = themeButton.querySelector('[aria-hidden="true"]');
    if (icon) icon.textContent = dark ? '☀' : '☾';
    themeButton.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  }
}

setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
themeButton?.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
