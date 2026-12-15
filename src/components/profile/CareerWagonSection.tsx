import React from "react";
import { TrackChangesRounded } from "@mui/icons-material";
import type { WagonSummary } from "../../utils/matchStats";
import WagonWheel from "../wagon/WagonWheel";
import { EmptyNote, Section } from "./ProfileUi";

/** Career wagon wheel: every scoring shot with a recorded direction. */
const CareerWagonSection: React.FC<{ wagon?: WagonSummary; premium?: boolean }> = ({ wagon, premium }) => (
  <Section title="Wagon wheel" icon={<TrackChangesRounded />} premium={premium}>
    {wagon && wagon.points.length > 0 ? (
      <WagonWheel shots={wagon.points} />
    ) : (
      <EmptyNote>
        No shot directions yet. They appear when the scorer turns on “Track shot directions” for a match.
      </EmptyNote>
    )}
  </Section>
);

export default CareerWagonSection;
