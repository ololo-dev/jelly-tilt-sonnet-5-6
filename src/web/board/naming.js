// The question "what is your name?", as a dialog.
import { nameFault } from '../../core/name.js';

// `storage` keeps the name on the device.
export function createNaming(page, storage) {
  const el = (id) => page.getElementById(id);
  const dialog = el('naming');
  const input = el('name-input');
  let answer = null;
  let asked = null;

  el('name-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const fault = nameFault(input.value);
    el('name-error').textContent = fault ?? '';
    if (fault) return;
    storage.setName(input.value);
    dialog.close();
  });
  el('name-skip').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    asked = null;
    answer(storage.name());
  });

  return {
    // Resolves to the name the device then has, or null if it has none.
    ask() {
      asked ??= new Promise((resolve) => {
        answer = resolve;
        input.value = storage.name() ?? '';
        el('name-error').textContent = '';
        dialog.showModal();
        input.focus();
      });
      return asked;
    },
  };
}
