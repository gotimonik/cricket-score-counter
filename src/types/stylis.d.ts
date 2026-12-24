// The few parts of stylis (Emotion's CSS compiler) that utils/phoneText.ts uses.
declare module "stylis" {
  export interface StylisElement {
    type: string;
    props: string[] | string;
    children: unknown;
    root: StylisElement | null;
    parent: StylisElement | null;
    return: string;
  }
  export const prefixer: (element: any, index: number, children: any[], callback: any) => string | void;
}
