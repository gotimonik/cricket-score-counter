import React from "react";
import { Button, Snackbar, type ButtonProps } from "@mui/material";
import { PictureAsPdfRounded } from "@mui/icons-material";
import { savePdf } from "../../utils/pdf";
import AppSpinner from "../AppSpinner";
import { ghostButtonSx } from "../ui/Pavilion";

interface Props extends Omit<ButtonProps, "onClick" | "startIcon"> {
  /** Makes the file. Import the drawing code inside it, so pages don't load it until it is needed. */
  make: () => Promise<Blob>;
  fileName: string;
  /** Goes with the file in the share menu. */
  url: string;
  /** For analytics: "scorecard_pdf", "points_table_pdf". */
  event: string;
}

/** Makes a PDF and saves it (browser) or opens the share menu (app). */
const PdfButton: React.FC<Props> = ({ make, fileName, url, event, children = "Download PDF", sx, disabled, ...rest }) => {
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState("");
  const run = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    try {
      await savePdf(await make(), fileName, url);
    } catch (err) {
      setProblem(err instanceof Error && err.message ? err.message : "Couldn't make the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        data-ga-click={event}
        {...rest}
        disabled={busy || disabled}
        aria-busy={busy}
        onClick={run}
        startIcon={busy ? <AppSpinner size={18} color="inherit" /> : <PictureAsPdfRounded />}
        sx={[{ ...ghostButtonSx, whiteSpace: "nowrap" }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      >
        {children}
      </Button>
      <Snackbar open={Boolean(problem)} autoHideDuration={5000} onClose={() => setProblem("")} message={problem} />
    </>
  );
};

export default PdfButton;
