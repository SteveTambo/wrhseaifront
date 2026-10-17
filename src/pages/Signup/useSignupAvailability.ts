import { useEffect, useState } from "react";
import { checkSignupAvailability } from "../../api/authApi";

export default function useSignupAvailability(
  usernameValue: string,
  emailValue: string,
) {
  const [availability, setAvailability] = useState<{
    username: boolean | null;
    email: boolean | null;
  }>({ username: null, email: null });
  const [checkingAvailability, setCheckingAvailability] = useState({
    username: false,
    email: false,
  });

  useEffect(() => {
    const username = usernameValue.trim().toLowerCase();
    const email = emailValue.trim().toLowerCase();
    const usernameReady = /^[a-zA-Z0-9_.]{3,30}$/.test(username);
    const emailReady = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    let cancelled = false;

    setAvailability({ username: null, email: null });
    setCheckingAvailability({ username: usernameReady, email: emailReady });
    if (!usernameReady && !emailReady) {
      return () => {
        cancelled = true;
      };
    }

    const timer = setTimeout(async () => {
      try {
        const [usernameResult, emailResult] = await Promise.all([
          usernameReady
            ? checkSignupAvailability({ username })
            : Promise.resolve(null),
          emailReady
            ? checkSignupAvailability({ email })
            : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setAvailability({
            username: usernameResult ? usernameResult.usernameAvailable : null,
            email: emailResult ? emailResult.emailAvailable : null,
          });
        }
      } catch {
        if (!cancelled) setAvailability({ username: null, email: null });
      } finally {
        if (!cancelled)
          setCheckingAvailability({ username: false, email: false });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [usernameValue, emailValue]);

  return { availability, checkingAvailability };
}
