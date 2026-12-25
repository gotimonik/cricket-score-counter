import { assignPanelKey, defaultPanelKeys, keyName, loadPanelKeys, PANEL_ACTIONS, savePanelKeys } from "../panelKeys";

const press = (key: string, code: string, more = {}) => keyName({ key, code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...more });

test("every button has its own ready-made key", () => {
  const keys = PANEL_ACTIONS.map((a) => a.key);
  expect(new Set(keys).size).toBe(keys.length);
  expect(new Set(PANEL_ACTIONS.map((a) => a.id)).size).toBe(keys.length);
});

test("names a key press", () => {
  expect(press("s", "KeyS")).toBe("S");
  expect(press("S", "KeyS", { ctrlKey: true, shiftKey: true })).toBe("Ctrl+Shift+S");
  expect(press("!", "Digit1", { shiftKey: true })).toBe("Shift+1");
  expect(press("1", "Numpad1")).toBe("1");
  expect(press("F5", "F5")).toBe("F5");
  // A French keyboard types "a" where a US one has "q".
  expect(press("a", "KeyQ")).toBe("A");
  expect(press("Shift", "ShiftLeft", { shiftKey: true })).toBe("");
});

test("a key belongs to one button, and is remembered", () => {
  localStorage.clear();
  const keys = assignPanelKey(defaultPanelKeys(), "hide", "R");
  expect(keys.hide).toBe("R");
  expect(keys.replay).toBe("");
  savePanelKeys(keys);
  expect(loadPanelKeys()).toEqual(keys);
  localStorage.setItem("csc-panel-keys", "{broken");
  expect(loadPanelKeys()).toEqual(defaultPanelKeys());
});
