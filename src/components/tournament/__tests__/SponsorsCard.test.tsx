import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MediaService from "../../../services/MediaService";
import TournamentService from "../../../services/TournamentService";
import * as resize from "../../../utils/imageResize";
import * as access from "../../../utils/bigScreenAccess";
import * as sponsorUtils from "../../../utils/sponsors";
import type { Sponsor } from "../../../utils/sponsors";
import SponsorsCard from "../SponsorsCard";
import SponsorStrip from "../SponsorStrip";

const sponsor = (id: string, extra: Partial<Sponsor> = {}): Sponsor => ({ id, name: id, logoUrl: "", link: "", dark: false, ...extra });
const Harness = ({ start }: { start: Sponsor[] }) => {
  const [list, setList] = React.useState(start);
  return <SponsorsCard tournamentId="t1" sponsors={list} onSaved={setList} />;
};
let save: jest.SpyInstance;
beforeEach(() => {
  save = jest.spyOn(TournamentService, "updateSponsors").mockImplementation(async (_id, list) => list.map((s, i) => ({ ...s, id: s.id || `new${i}` })));
});
afterEach(() => jest.restoreAllMocks());

test("adds a sponsor with a logo, uploaded once on save", async () => {
  jest.spyOn(resize, "resizeLogoToDataUrl").mockResolvedValue("data:image/png;base64,AA");
  jest.spyOn(sponsorUtils, "isLightLogo").mockResolvedValue(true);
  const upload = jest.spyOn(MediaService, "uploadImage").mockResolvedValue("https://api.example/api/v1/media/1");
  render(<Harness start={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "Add sponsor" }));
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "City Sports" } });
  fireEvent.change(screen.getByLabelText("Sponsor logo"), { target: { files: [new File(["x"], "logo.png", { type: "image/png" })] } });
  // White logo: the dark background turns itself on.
  expect(await screen.findByLabelText(/Dark background/)).toBeChecked();
  expect(upload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("button", { name: "Edit City Sports" })).toBeInTheDocument();
  expect(upload).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith("t1", [{ id: "", name: "City Sports", logoUrl: "https://api.example/api/v1/media/1", link: "", dark: true }]);
});

test("reorders, removes, and keeps the dialog open when the server says no", async () => {
  render(<Harness start={[sponsor("Alpha"), sponsor("Beta")]} />);
  fireEvent.click(screen.getByRole("button", { name: "Move Beta up" }));
  await waitFor(() => expect(save.mock.calls[0][1].map((s: Sponsor) => s.id)).toEqual(["Beta", "Alpha"]));
  await waitFor(() => expect(screen.getByRole("button", { name: "Move Beta up" })).toBeDisabled());

  save.mockRejectedValueOnce(new Error("The website of Alpha isn't a valid link."));
  await waitFor(() => expect(screen.getByRole("button", { name: "Edit Alpha" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Edit Alpha" }));
  fireEvent.change(screen.getByLabelText(/Website/), { target: { value: "nope" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("The website of Alpha isn't a valid link.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Remove Alpha" }));
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  await waitFor(() => expect(screen.queryByText("Alpha")).not.toBeInTheDocument());
});

test("viewers: logos link out as sponsored, a sponsor without a logo shows its name", () => {
  const { container, rerender } = render(<SponsorStrip sponsors={[]} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<SponsorStrip sponsors={[sponsor("Alpha", { logoUrl: "https://x.example/a.png", link: "https://alpha.example/" }), sponsor("Beta")]} />);
  const link = screen.getByRole("link", { name: "Alpha" });
  expect(link).toHaveAttribute("href", "https://alpha.example/");
  expect(link.getAttribute("rel")).toContain("sponsored");
  expect(screen.getByText("Beta")).toBeInTheDocument();
  // A picture that doesn't load turns into the name.
  fireEvent.error(screen.getByRole("img", { name: "Alpha" }));
  expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  expect(screen.queryByRole("img", { name: "Alpha" })).not.toBeInTheDocument();
});

test("the owner adds his own kinds of sponsor, also without pressing Add", async () => {
  jest.spyOn(access, "canManageBigScreen").mockReturnValue(true);
  render(<Harness start={[sponsor("Alpha", { roles: ["four"], roleText: "Trophy sponsor" })]} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit Alpha" }));
  const add = (text: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Add your own kind" }));
    fireEvent.change(screen.getByLabelText("Your own kind"), { target: { value: text } });
  };
  add("  Food   partner ");
  fireEvent.keyDown(screen.getByLabelText("Your own kind"), { key: "Enter" });
  expect(screen.getByRole("button", { name: "Remove Food partner" })).toBeInTheDocument();
  // The same one again isn't added.
  add("food partner");
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove Trophy sponsor" }));
  add("Water sponsor");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Food partner · Water sponsor · Four sponsor")).toBeInTheDocument();
  expect(save.mock.calls[0][1][0]).toMatchObject({ roles: ["four"], roleText: "Food partner · Water sponsor" });
});

test("three own kinds at most", () => {
  const { addOwnKind, sponsorTitle } = sponsorUtils;
  const three = ["A one", "B two", "C three", "D four"].reduce(addOwnKind, "");
  expect(three).toBe("A one · B two · C three");
  expect(addOwnKind("", "title SPONSOR")).toBe("");
  expect(sponsorTitle(sponsor("x", { roleText: three }))).toBe("A one");
});

test("nobody is called main sponsor; only a title sponsor is bigger", () => {
  const four = sponsor("Alpha", { roles: ["four"] });
  const title = sponsor("Beta", { roles: ["title"] });
  const plain = [sponsor("One"), sponsor("Two")];
  expect(sponsorUtils.bigSponsors([four, sponsor("Six", { roles: ["six"] })])).toEqual([]);
  expect(sponsorUtils.bigSponsors([four, title])).toEqual([title]);
  expect(sponsorUtils.bigSponsors(plain)).toEqual([plain[0]]);
  render(<SponsorStrip sponsors={[four, title]} />);
  expect(screen.getByText("Title sponsor")).toBeInTheDocument();
  expect(screen.queryByText(/main sponsor/i)).not.toBeInTheDocument();
});
