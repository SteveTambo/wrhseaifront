import { useEffect, useState } from "react";
import type { Account } from "../../api/authApi";
import { fetchAccount } from "../../api/accountApi";
import { fetchShared } from "../../lib/sharedFetch";

interface ProfileForm {
  username: string;
  email: string;
}

interface ProfileFormAction {
  type: "profile-replace";
  form: ProfileForm;
}

interface UseProfileAccountDataOptions {
  accountScope: string | null;
  dispatchAccountForms: (action: ProfileFormAction) => void;
  refreshAccount: (account: Account) => void;
}

export default function useProfileAccountData({
  accountScope,
  dispatchAccountForms,
  refreshAccount,
}: UseProfileAccountDataOptions) {
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchShared(accountScope, "account", () => fetchAccount())
      .then((account) => {
        if (cancelled) return;
        dispatchAccountForms({
          type: "profile-replace",
          form: { username: account.username, email: account.email },
        });
        refreshAccount(account);
      })
      .catch(() => {
        // Keep the cached account if the network request fails.
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accountScope, dispatchAccountForms, refreshAccount]);

  return profileLoading;
}
