import React from "react";
import "@testing-library/jest-dom";
import { render, screen, within } from "@testing-library/react";
import Footer from "../Footer";

it("links to our YouTube, Facebook, Instagram and X pages", () => {
  render(<Footer />);
  const nav = within(screen.getByRole("navigation", { name: "Follow us" }));
  const expected = {
    YouTube: "https://www.youtube.com/@cricketscorecounter",
    Facebook: "https://www.facebook.com/cricketscorecounter",
    Instagram: "https://www.instagram.com/cricket_score_counter",
    X: "https://x.com/csc_play",
  };
  Object.entries(expected).forEach(([name, href]) => {
    const link = nav.getByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
  });
});
