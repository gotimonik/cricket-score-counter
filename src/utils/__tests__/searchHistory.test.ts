import { codeIn, forgetSearches, keepSearch, recentSearches } from "../searchHistory";
import { isTextField } from "../textField";

test("the last searches: newest first, each once, six at most", () => {
  ["a1", "b2", "c3", "d4", "e5", "f6", "g7", "B2"].forEach(keepSearch);
  expect(recentSearches()).toEqual(["B2", "g7", "f6", "e5", "d4", "c3"]);
  forgetSearches();
  expect(recentSearches()).toEqual([]);
});

test("codes are told from names", () => {
  expect(codeIn(" ab2c3d4 ")?.path).toBe("/auction/AB2C3D4");
  expect(codeIn("TABC234")?.path).toBe("/join-game/TABC234");
  expect(codeIn("x7k2p9")?.path).toBe("/join-game/X7K2P9");
  ["Sharma", "Arjunan", "123456", "Mumbai 11", ""].forEach((name) => expect(codeIn(name)).toBeNull());
});

test("what counts as a field", () => {
  document.body.innerHTML = '<input><textarea></textarea><div contenteditable="true"><b>x</b></div><p>x</p>';
  const at = (s: string) => isTextField(document.querySelector(s));
  expect([at("input"), at("textarea"), at("b"), at("p"), isTextField(document)]).toEqual([true, true, true, false, false]);
});
