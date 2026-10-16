import React from "react";
import DeleteAccountDialog from "./DeleteAccountDialog";
import TeamMemberOtpDialog from "./TeamMemberOtpDialog";

/** @param {any} props */
export default function ProfileDialogs({ team, account }) {
  return (
    <>
      <TeamMemberOtpDialog {...team} />
      <DeleteAccountDialog {...account} />
    </>
  );
}
