import { useEffect, useRef, useState } from "react";

export default function useStoreProfileDirtyState(
  form: unknown,
  loading: boolean,
  store: unknown,
) {
  const formSnapshot = JSON.stringify(form);
  const snapshotRef = useRef(formSnapshot);
  snapshotRef.current = formSnapshot;
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  useEffect(() => {
    setSavedSnapshot(loading ? null : snapshotRef.current);
  }, [loading, store]);
  return savedSnapshot !== null && formSnapshot !== savedSnapshot;
}
