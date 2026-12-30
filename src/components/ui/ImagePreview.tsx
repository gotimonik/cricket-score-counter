import React from "react";
import { Box, ButtonBase, Fade, IconButton, Modal, Typography } from "@mui/material";
import { CloseRounded } from "@mui/icons-material";

const WIDEST = 560;
/** A little larger than the file itself still looks sharp; more than this turns soft. */
const MAX_STRETCH = 1.5;

/** Width on the page: never stretched far past the file, and as wide as the picture itself is, so no bars beside it. */
export const previewWidth = (width: number, height: number): string =>
  // Some SVGs have no size of their own.
  width > 0 && height > 0
    ? `min(92vw, ${Math.round(Math.min(WIDEST, width * MAX_STRETCH))}px, calc((100vh - 190px) * ${(width / height).toFixed(4)}))`
    : `min(92vw, ${WIDEST}px)`;

const Picture: React.FC<{ src: string; name: string }> = ({ src, name }) => {
  // Its size is known once it is loaded; shown from then on, so it doesn't jump.
  const [width, setWidth] = React.useState("");
  return (
    <Box
      component="img"
      src={src}
      alt={name}
      onLoad={(event: React.SyntheticEvent<HTMLImageElement>) => setWidth(previewWidth(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))}
      onError={() => setWidth(previewWidth(0, 0))}
      onClick={(event: React.MouseEvent) => event.stopPropagation()}
      // White behind it: many logos are see-through with dark lettering.
      sx={{ display: "block", width: width || previewWidth(0, 0), opacity: width ? 1 : 0, minHeight: 0, maxHeight: "calc(100% - 60px)", objectFit: "contain", borderRadius: 3, background: "#fff", boxShadow: "0 24px 70px rgba(0,0,0,0.55)", cursor: "default" }}
    />
  );
};

/** A picture in full on a dark page: tap outside, the cross or Esc closes it. */
export const ImagePreview: React.FC<{ open: boolean; src: string; name: string; onClose: () => void }> = ({ open, src, name, onClose }) => (
  <Modal open={open} onClose={onClose} aria-label={name} closeAfterTransition slotProps={{ backdrop: { sx: { background: "rgba(4,14,10,0.88)", backdropFilter: "blur(4px)" } } }}>
    <Fade in={open} timeout={180}>
      <Box
        onClick={onClose}
        sx={{ position: "fixed", inset: 0, outline: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, p: 2, pt: "calc(var(--app-top-inset, 0px) + 64px)", pb: "calc(var(--app-bottom-inset, 0px) + 24px)", cursor: "zoom-out" }}
      >
        <IconButton
          aria-label="Close"
          onClick={onClose}
          sx={{ position: "absolute", top: "calc(var(--app-top-inset, 0px) + 12px)", right: 12, width: 44, height: 44, color: "#fff", background: "rgba(255,255,255,0.14)", "&:hover": { background: "rgba(255,255,255,0.26)" } }}
        >
          <CloseRounded />
        </IconButton>
        <Picture key={src} src={src} name={name} />
        <Typography sx={{ maxWidth: "min(92vw, 560px)", textAlign: "center", fontWeight: 800, fontSize: 18, lineHeight: 1.3, color: "#fff !important", overflowWrap: "anywhere" }}>{name}</Typography>
      </Box>
    </Fade>
  </Modal>
);

/** Makes a logo or photo open in full. Without a picture the content is shown as it is. */
const PreviewableImage: React.FC<{ src?: string; name: string; radius?: number | string; /** Takes the whole box around it. */ fill?: boolean; children: React.ReactNode }> = ({ src, name, radius = "50%", fill = false, children }) => {
  const [open, setOpen] = React.useState(false);
  if (!src) return <>{children}</>;
  return (
    <>
      <ButtonBase
        type="button"
        aria-label={`View picture of ${name}`}
        aria-haspopup="dialog"
        data-ga-click="image_preview_open"
        onClick={(event) => {
          // It may lie inside something that opens a page.
          event.stopPropagation();
          setOpen(true);
        }}
        sx={{ flex: "none", ...(fill ? { display: "block", width: "100%", height: "100%", overflow: "hidden" } : {}), borderRadius: radius, cursor: "zoom-in", transition: "transform 160ms ease", "&:hover": { transform: "scale(1.05)" }, "&.Mui-focusVisible": { outline: "3px solid #D9B45A", outlineOffset: 2 } }}
      >
        {children}
      </ButtonBase>
      <ImagePreview open={open} src={src} name={name} onClose={() => setOpen(false)} />
    </>
  );
};

export default PreviewableImage;
