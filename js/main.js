// Keep the footer year current without requiring a build step.
const year = document.querySelector('[data-current-year]');
if (year) year.textContent = new Date().getFullYear();


// Copy the contact email and announce the result accessibly.
const emailButton = document.querySelector('[data-copy-email]');
const copyStatus = document.querySelector('[data-copy-status]');

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement('textarea');
  temporaryInput.value = text;
  temporaryInput.setAttribute('readonly', '');
  temporaryInput.style.position = 'fixed';
  temporaryInput.style.opacity = '0';
  document.body.append(temporaryInput);
  temporaryInput.select();
  const copied = document.execCommand('copy');
  temporaryInput.remove();
  if (!copied) throw new Error('Clipboard copy failed');
}

if (emailButton && copyStatus) {
  let statusTimer;
  emailButton.addEventListener('click', async () => {
    try {
      await copyText(emailButton.dataset.copyEmail);
      copyStatus.textContent = 'Copied!';
      emailButton.setAttribute('aria-label', 'Email address copied');
      window.clearTimeout(statusTimer);
      statusTimer = window.setTimeout(() => {
        copyStatus.textContent = '';
        emailButton.setAttribute('aria-label', `Copy ${emailButton.dataset.copyEmail}`);
      }, 2200);
    } catch {
      copyStatus.textContent = 'Copy failed';
      emailButton.setAttribute('aria-label', 'Could not copy email address');
    }
  });
}


// The bottom fade previews more platforms; expand the stack on demand.
const platformsToggle = document.querySelector('#platforms-toggle');
const platformsStack = document.querySelector('#platforms-stack');
if (platformsToggle && platformsStack) {
  platformsToggle.addEventListener('click', () => {
    const expanded = platformsToggle.getAttribute('aria-expanded') !== 'true';
    platformsToggle.setAttribute('aria-expanded', String(expanded));
    platformsStack.classList.toggle('is-expanded', expanded);
    platformsStack.classList.toggle('is-collapsed', !expanded);
    platformsToggle.querySelector('.toggle-label').textContent = expanded ? 'See less' : 'See more';
    platformsToggle.querySelector('.toggle-chevron').textContent = expanded ? '⌃' : '⌄';
  });
}
