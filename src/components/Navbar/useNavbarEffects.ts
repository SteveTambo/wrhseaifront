import {
  useEffect,
  type MutableRefObject,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";
import useBackButton from "../../hooks/useBackButton";
import type { AppDispatch } from "../../redux/store";
import { refreshCredentials } from "../../redux/authSlice";
import type { fetchAccount } from "../../api/accountApi";
import { detectCountry } from "../../lib/detectCountry";

interface NavbarEffectsOptions {
  dispatch: AppDispatch;
  setPersistedStateReady: (ready: boolean) => void;
  setCountryCode: (country: string) => void;
  setFlagFailed: (failed: boolean) => void;
  accountData: Awaited<ReturnType<typeof fetchAccount>> | undefined;
  currentUserId: string | number | undefined;
  areasFailed: boolean;
  areasLoading: boolean;
  refetchAreas: () => unknown;
  searchOpen: boolean;
  areasMenuOpen: boolean;
  infoMenuOpen: boolean;
  areasRetryForMenuRef: MutableRefObject<boolean>;
  locationKey: string;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  setAccountMenuOpen: Dispatch<SetStateAction<boolean>>;
  setAreasMenuOpen: Dispatch<SetStateAction<boolean>>;
  setInfoMenuOpen: Dispatch<SetStateAction<boolean>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setSearchOpen: Dispatch<SetStateAction<boolean>>;
  setWalletModalOpen: Dispatch<SetStateAction<boolean>>;
  closeMobileMenu: () => void;
  menuOpen: boolean;
  menuTriggerRef: RefObject<HTMLButtonElement | null>;
  areasMenuRef: RefObject<HTMLDivElement | null>;
  closeAreasMenu: () => void;
  infoMenuRef: RefObject<HTMLDivElement | null>;
  closeInfoMenu: () => void;
  accountMenuOpen: boolean;
  accountMenuRef: RefObject<HTMLDivElement | null>;
  accountTriggerRef: RefObject<HTMLButtonElement | null>;
  closeAccountMenu: () => void;
  cartOpen: boolean;
  logoutTimerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  sessionGeneration: number;
  setLoggingOut: (value: boolean) => void;
}

function useDismissMenu(
  open: boolean,
  ref: RefObject<HTMLDivElement | null>,
  close: () => void,
  triggerRef?: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (
        !(event.target instanceof Node) ||
        !ref.current?.contains(event.target)
      )
        close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        triggerRef?.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, ref, close, triggerRef]);
}

export default function useNavbarEffects(options: NavbarEffectsOptions) {
  const {
    dispatch,
    setPersistedStateReady,
    setCountryCode,
    setFlagFailed,
    accountData,
    currentUserId,
    areasFailed,
    areasLoading,
    refetchAreas,
    searchOpen,
    areasMenuOpen,
    infoMenuOpen,
    areasRetryForMenuRef,
    locationKey,
    setMenuOpen,
    setAccountMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setOpen,
    setSearchOpen,
    setWalletModalOpen,
    closeMobileMenu,
    menuOpen,
    menuTriggerRef,
    areasMenuRef,
    closeAreasMenu,
    infoMenuRef,
    closeInfoMenu,
    accountMenuOpen,
    accountMenuRef,
    accountTriggerRef,
    closeAccountMenu,
    cartOpen,
    logoutTimerRef,
    sessionGeneration,
    setLoggingOut,
  } = options;

  useEffect(
    () => setPersistedStateReady(true),
    [dispatch, setPersistedStateReady],
  );
  useEffect(() => {
    let cancelled = false;
    detectCountry().then((country) => {
      if (cancelled) return;
      setCountryCode(country);
      setFlagFailed(false);
    });
    return () => {
      cancelled = true;
    };
  }, [setCountryCode, setFlagFailed]);
  useEffect(() => {
    if (accountData && currentUserId !== undefined) {
      dispatch(
        refreshCredentials({
          user: accountData,
          expectedUserId: currentUserId,
        }),
      );
    }
  }, [accountData, currentUserId, dispatch]);
  useEffect(() => {
    if (!searchOpen && !areasMenuOpen) {
      areasRetryForMenuRef.current = false;
    } else if (areasFailed && !areasLoading && !areasRetryForMenuRef.current) {
      areasRetryForMenuRef.current = true;
      refetchAreas();
    }
  }, [
    searchOpen,
    areasMenuOpen,
    areasFailed,
    areasLoading,
    refetchAreas,
    areasRetryForMenuRef,
  ]);
  useEffect(() => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setOpen(false);
    setSearchOpen(false);
    setWalletModalOpen(false);
  }, [
    locationKey,
    setMenuOpen,
    setAccountMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setOpen,
    setSearchOpen,
    setWalletModalOpen,
  ]);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mobile = window.matchMedia("(max-width: 768px)");
    const closeAtDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) closeMobileMenu();
    };
    mobile.addEventListener?.("change", closeAtDesktop);
    return () => mobile.removeEventListener?.("change", closeAtDesktop);
  }, [closeMobileMenu]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closeMobileMenu();
      menuTriggerRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMobileMenu, menuTriggerRef]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  useDismissMenu(areasMenuOpen, areasMenuRef, closeAreasMenu);
  useDismissMenu(infoMenuOpen, infoMenuRef, closeInfoMenu);
  useDismissMenu(
    accountMenuOpen,
    accountMenuRef,
    closeAccountMenu,
    accountTriggerRef,
  );
  useBackButton(menuOpen, closeMobileMenu);
  useBackButton(cartOpen, () => setOpen(false));
  useBackButton(accountMenuOpen, () => setAccountMenuOpen(false));
  useBackButton(areasMenuOpen, closeAreasMenu);
  useBackButton(infoMenuOpen, closeInfoMenu);
  useEffect(() => {
    if (logoutTimerRef.current === null) return;
    clearTimeout(logoutTimerRef.current);
    logoutTimerRef.current = null;
    setLoggingOut(false);
  }, [logoutTimerRef, sessionGeneration, setLoggingOut]);
  useEffect(
    () => () => {
      if (logoutTimerRef.current !== null) clearTimeout(logoutTimerRef.current);
    },
    [logoutTimerRef],
  );
}
