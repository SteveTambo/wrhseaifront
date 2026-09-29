// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { Dialog } from "@mui/material";

import "../Cart/Cart.scss";

const DonationDialog = ({ open, onClose, children }) => (
  <Dialog
    open={open}
    onClose={onClose}
    maxWidth="xs"
    fullWidth
    className="donationDialog"
    PaperProps={{ className: "paymentDialogPaper donationDialogPaper" }}
  >
    {children}
  </Dialog>
);

export default DonationDialog;
