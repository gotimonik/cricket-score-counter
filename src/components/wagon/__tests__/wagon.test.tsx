import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ShotDirectionPicker from "../ShotDirectionPicker";
import InningsWagonWheel from "../InningsWagonWheel";
import { pointFromEvent } from "../Ground";

const fakeSvg = () =>
  ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 220, height: 220 }) }) as unknown as SVGSVGElement;

describe("pointFromEvent", () => {
  it("maps a tap to ground coordinates (keeper at the top, a right-hander's off side on the left), clamped to the boundary", () => {
    // Centre of a 220px box is the batter; 100px = the boundary radius.
    expect(pointFromEvent({ clientX: 110, clientY: 10 }, fakeSvg())).toEqual({ x: 0, y: -1 });
    expect(pointFromEvent({ clientX: 110, clientY: 210 }, fakeSvg())).toEqual({ x: 0, y: 1 });
    expect(pointFromEvent({ clientX: 60, clientY: 110 }, fakeSvg())).toEqual({ x: 0.5, y: 0 });
    expect(pointFromEvent({ clientX: 1, clientY: 110 }, fakeSvg())).toEqual({ x: 1, y: 0 });
    expect(pointFromEvent({ clientX: 110, clientY: 111 }, fakeSvg())).toBeNull();
  });
});

describe("ShotDirectionPicker", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("records a tap (marked left-handed when set) and can be skipped", () => {
    const onPick = jest.fn();
    const onSkip = jest.fn();
    render(
      <ShotDirectionPicker open batter="Asha" runs={4} leftHanded onLeftHandedChange={() => {}} onPick={onPick} onSkip={onSkip} />,
    );
    const ground = screen.getByRole("img", { name: "Tap where the ball went" }) as unknown as SVGSVGElement;
    ground.getBoundingClientRect = fakeSvg().getBoundingClientRect;
    // jsdom has no PointerEvent; a MouseEvent named pointerdown carries the coordinates.
    fireEvent(ground, new MouseEvent("pointerdown", { bubbles: true, clientX: 60, clientY: 110 }));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    // A four tapped halfway out is pushed to the boundary in that direction.
    expect(onPick).toHaveBeenCalledWith({ x: 1, y: 0, lh: true });
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onSkip).toHaveBeenCalled();
  });
});

describe("ShotDirectionPicker, non-boundary", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("keeps a single where it was tapped", () => {
    const onPick = jest.fn();
    render(<ShotDirectionPicker open runs={1} leftHanded={false} onLeftHandedChange={() => {}} onPick={onPick} onSkip={() => {}} />);
    const ground = screen.getByRole("img", { name: "Tap where the ball went" }) as unknown as SVGSVGElement;
    ground.getBoundingClientRect = fakeSvg().getBoundingClientRect;
    fireEvent(ground, new MouseEvent("pointerdown", { bubbles: true, clientX: 60, clientY: 110 }));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(onPick).toHaveBeenCalledWith({ x: 0.5, y: 0 });
  });
});

describe("InningsWagonWheel", () => {
  const run = (value: number, striker: string, shot?: { x: number; y: number }) => ({
    type: "run",
    value,
    striker,
    nonStriker: striker === "A" ? "B" : "A",
    bowler: "X",
    ...(shot ? { shot } : {}),
  });

  it("renders nothing without shot directions", () => {
    const { container } = render(
      <InningsWagonWheel overs={{ 0: [run(1, "A"), run(4, "B")] }} battingTeam="T1" bowlingTeam="T2" ballsPerOver={6} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("draws one line per scoring shot and filters by batter", () => {
    render(
      <InningsWagonWheel
        overs={{ 0: [run(4, "A", { x: 0.8, y: 0.5 }), run(6, "B", { x: -0.8, y: 0.5 }), run(1, "A", { x: 0.1, y: -0.9 })] }}
        battingTeam="T1"
        bowlingTeam="T2"
        ballsPerOver={6}
      />,
    );
    const lines = () => screen.getAllByTestId("wagon-shot");
    expect(screen.getByText("Wagon wheel")).toBeInTheDocument();
    expect(lines()).toHaveLength(3);
    fireEvent.click(screen.getByText("A 5"));
    expect(lines()).toHaveLength(2);
    // A's four (tapped at 0.8, 0.5) is drawn to the rope, the single isn't.
    const four = lines().find((l) => l.getAttribute("stroke") === "#4fb3ff")!;
    expect(Math.hypot(Number(four.getAttribute("x2")), Number(four.getAttribute("y2")))).toBeCloseTo(100, 0);
  });
});

describe("HistoryModal shot editing", () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const HistoryModal = require("../../../modals/HistoryModal").default;
  const events = {
    T1: {
      0: [
        { type: "run", value: 0, striker: "A" },
        { type: "run", value: 4, striker: "A", shot: { x: 0.5, y: 0.5 } },
        { type: "run", value: 2, striker: "B" },
        { type: "wide", value: 1, striker: "A" },
      ],
    },
  };

  it("makes only scoring shots tappable and reports which ball", () => {
    const onEditShot = jest.fn();
    render(<HistoryModal open handleClose={() => {}} teams={["T1", "T2"]} recentEventsByTeams={events} onEditShot={onEditShot} />);
    expect(screen.getByRole("button", { name: "4 run(s): change shot direction" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "2 run(s): add shot direction" }));
    expect(onEditShot).toHaveBeenCalledWith("T1", 0, 2, events.T1[0][2]);
    expect(screen.queryByRole("button", { name: /WD/ })).toBeNull();
  });

  it("is read-only without onEditShot (viewers)", () => {
    render(<HistoryModal open handleClose={() => {}} teams={["T1", "T2"]} recentEventsByTeams={events} />);
    expect(screen.queryByRole("button", { name: /shot direction/ })).toBeNull();
  });
});
