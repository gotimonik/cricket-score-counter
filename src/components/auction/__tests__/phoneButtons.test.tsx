import React from "react";
import { render } from "@testing-library/react";
import { Button, ThemeProvider } from "@mui/material";
import { theme } from "../../../theme";
import { AuctionTheme } from "../kit";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: "/" }), useParams: () => ({}) }), { virtual: true });

const phoneRules = () =>
  Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules)).map((rule) => rule.cssText).filter((css) => css.includes("max-width:599.95px") && css.includes("MuiButton-root")).join("\n");

test("auction buttons are a size smaller on phones, like the app's", () => {
  render(<ThemeProvider theme={theme}><Button>App</Button></ThemeProvider>);
  expect(phoneRules()).toContain("font-size: 0.8125rem");
  expect(phoneRules()).not.toContain("min-height: 38px");
  render(<AuctionTheme><Button>Auction</Button></AuctionTheme>);
  expect(phoneRules()).toContain("min-height: 38px");
});
