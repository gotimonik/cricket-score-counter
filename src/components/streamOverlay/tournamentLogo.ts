import React from "react";

/** The tournament on the graphics: its logo goes wherever a card shows its name (CardHeader). */
export const TournamentLogo = React.createContext<{ name: string; logoUrl: string }>({ name: "", logoUrl: "" });
