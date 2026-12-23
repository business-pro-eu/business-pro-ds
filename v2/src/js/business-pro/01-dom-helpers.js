  // Text pentru căutare fără majuscule și diacritice (global, folosit și de module).
  const bpFold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  window.bpFold = bpFold;

  const focusableSelector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  let activeDialog = null;
  let activeTrigger = null;
  const themeStorageKey = 'bp-theme';

  function bpIcon(...names) {
    const icon = document.createElement('i');
    icon.classList.add('bp-icon', ...names);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function textElement(tagName, className, text = '') {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

