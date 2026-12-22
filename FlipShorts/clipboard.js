// The reader is an extension frame inside a web page, and that page's permissions policy can refuse the clipboard API.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* Fall through to a selection copy, which the policy does not cover. */ }
  const previous = document.activeElement;
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  box.setAttribute('aria-hidden', 'true');
  box.className = 'copy-source';
  document.body.append(box);
  box.focus({ preventScroll: true });
  box.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* Reported to the reader by the caller. */ }
  box.remove();
  previous?.focus?.({ preventScroll: true });
  return copied;
}
