// Typing the word is deliberate friction. This action destroys the
// merchant's storefront along with the login, and a dialog whose only
// control is a red button is one mis-tap away from doing that.
import React, { type ComponentProps } from "react";
import DeleteAccountDialog from "./DeleteAccountDialog";
import TeamMemberOtpDialog from "./TeamMemberOtpDialog";

interface ProfileDialogsProps {
  team: ComponentProps<typeof TeamMemberOtpDialog>;
  account: ComponentProps<typeof DeleteAccountDialog>;
}

export default function ProfileDialogs({ team, account }: ProfileDialogsProps) {
  return (
    <>
      <TeamMemberOtpDialog {...team} />
      <DeleteAccountDialog {...account} />
    </>
  );
}
