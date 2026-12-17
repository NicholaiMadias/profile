// Injected into the current tab only when the user presses Fill on a login.
// It must stay self-contained: Chrome serialises this function into the page.
export function fillCredentials(username, password) {
  const visible = element => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0
      && !element.disabled && !element.readOnly;
  };
  const setValue = (element, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    element.focus();
    setter.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const passwords = [...document.querySelectorAll('input[type="password"]')].filter(visible);
  const passwordField = passwords.find(field => /current|password/i.test(field.autocomplete || '') && !/new/i.test(field.autocomplete || '')) || passwords[0] || null;
  const scope = passwordField?.form || document;
  const candidates = [...scope.querySelectorAll('input')].filter(field => visible(field)
    && ['text', 'email', 'tel', ''].includes((field.getAttribute('type') || '').toLowerCase()));
  const usernameField = candidates.find(field => /username|email/i.test(field.autocomplete || ''))
    || (passwordField ? candidates.filter(field => field.compareDocumentPosition(passwordField) & Node.DOCUMENT_POSITION_FOLLOWING).pop() : null)
    || candidates.find(field => /user|email|login|account/i.test(`${field.name} ${field.id} ${field.placeholder}`))
    || null;
  let filled = 0;
  if (usernameField && username) { setValue(usernameField, username); filled += 1; }
  if (passwordField && password) { setValue(passwordField, password); filled += 1; }
  return { filled, foundPassword: Boolean(passwordField), foundUsername: Boolean(usernameField) };
}
