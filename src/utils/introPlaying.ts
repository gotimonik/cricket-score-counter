/** While the opening animation of the apps plays (appIntro.ts): ads and Google's questions wait for it. */
let playing: Promise<void> | null = null;
let end: () => void = () => undefined;

export const introStarts = (): void => {
  playing = new Promise((resolve) => {
    end = resolve;
  });
};
export const introEnds = (): void => {
  end();
  playing = null;
};
/** null: nothing plays. */
export const introPlaying = (): Promise<void> | null => playing;
