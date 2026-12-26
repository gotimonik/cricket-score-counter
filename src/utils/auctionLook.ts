/** First letters of a name, for a paddle or a player without a photo. */
export const letters = (name: string): string => {
  const words = name.split(/\s+/).filter(Boolean);
  const first = (w: string) => Array.from(w)[0];
  return (words.length > 1 ? words.slice(0, 3).map(first) : Array.from(name.trim()).slice(0, 2)).join("").toUpperCase();
};

/** Dark or white text, whichever can be read on this team colour. */
export const inkOn = (color: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // White needs 3:1 on big letters.
  return 1.05 / (light + 0.05) >= 3 ? "#ffffff" : "#0f2e25";
};
