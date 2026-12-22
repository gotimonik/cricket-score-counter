/**
 * Theme colours for the stream graphics (utils/overlayThemes.ts). StreamOverlay
 * sets the variables on the page; the fallbacks are the green and gold theme.
 */
export const HI = "var(--csc-hi, #D9B45A)";
export const HI_BAR = "var(--csc-hi-bar, linear-gradient(180deg, #F6E1A2 0%, #D9B45A 100%))";
export const HI_INK = "var(--csc-hi-ink, #F1D68A)";
export const ON_HI = "var(--csc-on-hi, #0F2E25)";
export const SECOND = "var(--csc-second, #43cea2)";
export const ACCENT = "var(--csc-accent, linear-gradient(135deg, #1f5443 0%, #0F2E25 100%))";
/** Right end of a title block: slanted by so many pixels, or straight (per theme). */
export const cutRight = (px: number) => `polygon(0 0, 100% 0, calc(100% - ${px}px * var(--csc-cut, 1)) 100%, 0 100%)`;
export const cutLeft = (px: number) => `polygon(calc(${px}px * var(--csc-cut, 1)) 0, 100% 0, 100% 100%, 0 100%)`;

// ---- Movement (per theme) ---------------------------------------------------
/** Everything ends on "transform: none", so the resting graphic is drawn sharp. */
export const LOOK_KEYFRAMES = `
@keyframes cscIn-wipe{from{opacity:0;transform:translateY(22px);clip-path:inset(100% -40px -40px -40px)}to{opacity:1;transform:none;clip-path:inset(-40px)}}
@keyframes cscIn-slide{from{opacity:0;transform:translateX(-70px);clip-path:inset(-40px 100% -40px -40px)}to{opacity:1;transform:none;clip-path:inset(-40px)}}
@keyframes cscIn-pop{0%{opacity:0;transform:scale(.86)}65%{opacity:1;transform:scale(1.025)}100%{opacity:1;transform:none}}
@keyframes cscFlash-wipe{0%{opacity:0;transform:translateY(16px) scale(.94)}60%{opacity:1;transform:translateY(0) scale(1.02)}100%{opacity:1;transform:none}}
@keyframes cscFlash-slide{0%{opacity:0;transform:translateX(-45%)}70%{opacity:1;transform:translateX(1.5%)}100%{opacity:1;transform:none}}
@keyframes cscFlash-pop{0%{opacity:0;transform:scale(.55)}55%{opacity:1;transform:scale(1.07)}78%{transform:scale(.98)}100%{opacity:1;transform:none}}
`;
/** Cards, panels and the changing stat. */
export const CARD_IN = "var(--csc-in, cscIn-wipe) 520ms cubic-bezier(.2,.8,.2,1)";
/** FOUR / SIX / WICKET ribbons. */
export const FLASH_IN = "var(--csc-flash, cscFlash-wipe) 460ms cubic-bezier(.2,.9,.3,1) both";
