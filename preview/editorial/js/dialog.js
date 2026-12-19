const focusable = 'a[href], button, input, select, textarea, [tabindex]';

export function modalFocus(dialog, onClose) {
  let trigger;
  let previousInert = [];

  dialog.addEventListener('keydown', (event) => {
    if (dialog.inert || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'Tab') {
      const items = [...dialog.querySelectorAll(focusable)]
        .filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
      const target = event.shiftKey ? items.at(-1) : items[0];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (target && (document.activeElement === edge || !items.includes(document.activeElement))) {
        event.preventDefault();
        target.focus();
      }
    }
  });

  return {
    open(invoker, initialFocus) {
      trigger = invoker;
      dialog.inert = false;
      dialog.hidden = false;
      dialog.removeAttribute('aria-hidden');
      initialFocus.focus({ preventScroll: true });
      previousInert = [];
      for (let layer = dialog; layer !== document.body; layer = layer.parentElement) {
        for (const sibling of layer.parentElement.children) {
          if (sibling !== layer && !sibling.inert) {
            sibling.inert = true;
            previousInert.push(sibling);
          }
        }
      }
    },
    close() {
      previousInert.forEach((element) => { element.inert = false; });
      previousInert = [];
      trigger?.focus({ preventScroll: true });
      dialog.inert = true;
      dialog.setAttribute('aria-hidden', 'true');
    }
  };
}
