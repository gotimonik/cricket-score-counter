/** Somewhere people type: a text box, a text area, or anything inside an editable box. */
export const isTextField = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('input, textarea, [contenteditable="true"], [contenteditable=""]') !== null;
