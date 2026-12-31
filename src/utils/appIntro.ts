import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { introEnds, introStarts } from "./introPlaying";

/*
 * The logo in 3D when the app is opened: the shield turns, the ball hits the
 * stumps, the bails jump. It takes over from the phone's own opening screen,
 * with the logo in the same place and size, while the app loads behind it.
 *
 * The 3D is a ready-made moving picture (see-through WebP, 800 px, 95 pictures
 * of 25 ms, the shield half as high as the picture): the phone is busy
 * starting the app then, and a live scene would stutter.
 */
const PICTURE = "/images/brand/app-intro.webp";
const PLAYS_MS = 2375;
const FADE_MS = 340;
/** However slow the phone is: nobody waits longer than this. */
const LONGEST_MS = 6000;
const SEEN_KEY = "csc-app-intro";

const CSS = `
.cscIntro{position:fixed;inset:0;z-index:99999;overflow:hidden;background:#0F2E25;transition:opacity ${FADE_MS}ms ease,transform ${FADE_MS}ms ease;touch-action:none;-webkit-user-select:none;user-select:none}
.cscIntro.leaves{opacity:0;transform:scale(1.08)}
.cscIntroHall{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#1b4838 0,#184134 11vmax,#14382d 22vmax,#0f2e25 33vmax,#0d2821 44vmax,#0a1f1a 70vmax)}
.cscIntroAll{position:absolute;left:50%;top:50%;width:0;height:0}
.cscIntroAll.plays{animation:cscIntroGrow 1300ms cubic-bezier(.3,0,.2,1) both}
.cscIntroAll img{position:absolute;max-width:none;transform:translate(-50%,-50%)}
.cscIntroStill{height:calc(var(--shield)*1.0095);width:auto;transition:opacity 110ms linear}
.cscIntroMoves{height:calc(var(--shield)*2);width:calc(var(--shield)*2)}
.cscIntroName{position:absolute;top:calc(var(--shield)*.66);left:-50vw;width:100vw;text-align:center;font:800 clamp(18px,5.6vw,30px)/1.2 Inter,-apple-system,"Segoe UI",Roboto,sans-serif;color:#F3D27A;opacity:0}
.cscIntroAll.plays .cscIntroName{animation:cscIntroName 600ms 1340ms cubic-bezier(.2,.8,.2,1) both}
@keyframes cscIntroGrow{to{transform:scale(1.14)}}
@keyframes cscIntroName{from{opacity:0;transform:translateY(14px) scale(.94)}to{opacity:1;transform:none}}
`;

const seen = (): boolean => {
  try {
    // Only when the app is opened, not when its page loads again.
    if (sessionStorage.getItem(SEEN_KEY)) return true;
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // storage blocked: it just plays
  }
  return false;
};

/** Call before the app is drawn. */
export const startAppIntro = (): void => {
  if (!Capacitor.isNativePlatform() || seen()) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const ios = Capacitor.getPlatform() === "ios";
  introStarts();

  const box = document.createElement("div");
  box.className = "cscIntro";
  box.setAttribute("aria-hidden", "true");
  // The shield as high as on the opening screen: iPhone LaunchScreen (its
  // picture fills the longer side), Android's 288 dp icon.
  box.style.setProperty("--shield", ios ? "21.96vmax" : "160px");
  // Android's own screen is plain green: there the light comes up slowly.
  box.innerHTML = `<style>${CSS}</style><div class="cscIntroHall"${ios ? "" : ' style="animation:cscIntroHall 700ms ease both"'}></div><style>@keyframes cscIntroHall{from{opacity:0}}</style><div class="cscIntroAll"><img class="cscIntroStill" src="/images/brand/badge.svg" alt=""><div class="cscIntroName">Cricket Score Counter</div></div>`;
  document.body.appendChild(box);
  const all = box.querySelector(".cscIntroAll") as HTMLElement;
  const still = box.querySelector(".cscIntroStill") as HTMLElement;

  let over = false;
  const leave = () => {
    if (over) return;
    over = true;
    void SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => undefined);
    box.classList.add("leaves");
    window.setTimeout(() => {
      box.remove();
      introEnds();
    }, FADE_MS);
  };
  // In a hurry: a tap opens the app at once.
  box.addEventListener("pointerdown", leave);
  window.setTimeout(leave, LONGEST_MS);

  /** Until there is something behind it. */
  const leaveWhenReady = () => {
    if (document.getElementById("root")?.hasChildNodes()) leave();
    else window.setTimeout(leaveWhenReady, 80);
  };

  const moves = new Image();
  moves.className = "cscIntroMoves";
  moves.alt = "";
  moves.src = PICTURE;
  moves
    .decode()
    .then(() => SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => undefined))
    .then(() => {
      if (over) return;
      // It starts to move when it is first shown.
      all.appendChild(moves);
      all.classList.add("plays");
      window.setTimeout(() => {
        still.style.opacity = "0";
      }, 60);
      window.setTimeout(leaveWhenReady, PLAYS_MS);
    })
    .catch(leave);
};
