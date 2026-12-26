import React from "react";
import { OVERLAY_DEMO } from "../../utils/overlayDemo";
import StreamOverlay from "../StreamOverlay";

/** /overlay/demo -- what the frame on /stream-graphics shows. */
const OverlayDemoPage: React.FC = () => <StreamOverlay demo={OVERLAY_DEMO} />;

export default OverlayDemoPage;
