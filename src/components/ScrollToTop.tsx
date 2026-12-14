import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ScrollToTop: React.FC = () => {
  const { pathname, state } = useLocation();
  // Pages that swap content in place (e.g. picking a ground in the 3D
  // explorer) pass { keepScroll: true } so the reader stays where they are.
  const keepScroll = Boolean((state as { keepScroll?: boolean } | null)?.keepScroll);

  useEffect(() => {
    if (keepScroll) return;
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant", // or "smooth"
    });
  }, [pathname, keepScroll]);

  return null;
};

export default ScrollToTop;
