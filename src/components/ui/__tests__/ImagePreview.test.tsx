import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import PreviewableImage, { previewWidth } from "../ImagePreview";

test("a small photo is not stretched far, a big one fills the page", () => {
  expect(previewWidth(150, 150)).toContain("225px");
  expect(previewWidth(1200, 600)).toContain("560px");
  expect(previewWidth(1200, 600)).toContain("* 2.0000");
  expect(previewWidth(0, 0)).toBe("min(92vw, 560px)");
});

test("opens on a tap, shows the picture once loaded, and closes", async () => {
  render(<PreviewableImage src="/a.jpg" name="Viraj"><span>V</span></PreviewableImage>);
  fireEvent.click(screen.getByRole("button", { name: "View picture of Viraj" }));
  const picture = screen.getByAltText("Viraj");
  expect(picture).toHaveStyle("opacity: 0");
  fireEvent.load(picture);
  expect(picture).toHaveStyle("opacity: 1");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
});
