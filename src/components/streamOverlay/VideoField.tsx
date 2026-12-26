import React from "react";
import { Box } from "@mui/material";

/** A field in the evening, where a stream would show the camera's picture. */
const VideoField: React.FC = () => (
  <Box component="svg" aria-hidden viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
    <defs>
      <linearGradient id="studio-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#274b6d" /><stop offset="1" stopColor="#e0a36a" /></linearGradient>
      <linearGradient id="studio-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b8a45" /><stop offset="1" stopColor="#2c5a2c" /></linearGradient>
    </defs>
    <rect width="160" height="38" fill="url(#studio-sky)" />
    <path d="M0 36c10-7 18-4 26-7s15 3 24 0 14-5 24-1 18-3 28 1 16-4 26 0 20-3 32 2v10H0z" fill="#24402f" />
    <rect y="36" width="160" height="54" fill="url(#studio-grass)" />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={i * 30 - 8} y="36" width="15" height="54" fill="#fff" opacity=".045" />)}
    <path d="M69 38h22l13 52H56z" fill="#cbb07a" />
    <path d="M66 45h28M60 76h40" stroke="#fff" strokeWidth=".6" />
    <g stroke="#f7ecd0" strokeWidth="1"><path d="M77.4 36v8M80 36v8M82.6 36v8" /></g>
    <g fill="#f4f1e8"><circle cx="88" cy="55" r="2.3" /><path d="M85 58h6l1.4 10h-2.6l-1.2 9h-2l-.2-9h-2.4z" /></g>
    <path d="M91 62l7 9" stroke="#e5c07f" strokeWidth="1.8" strokeLinecap="round" />
    <g fill="#c8202f"><circle cx="66" cy="42" r="1.6" /><path d="M64 44h4l.8 6-1.2 6h-3l-1.2-6z" /></g>
    <circle cx="75" cy="49" r=".9" fill="#fff" />
  </Box>
);

export default VideoField;
