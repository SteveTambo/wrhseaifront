import { useEffect, useState } from "react";
import { makeRequest } from "../makeRequest";

const useFetch = (url, params) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  // JSON.stringify(params) in the dep array, not `params` itself — callers
  // pass a fresh object literal on every render, which would otherwise
  // re-fetch on every render regardless of whether the actual filter
  // values changed.
  const paramsKey = JSON.stringify(params || {});

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(false);
        const res = await makeRequest.get(url, {
          params,
          signal: controller.signal,
        });
        if (active) setData(res.data.data);
      } catch (err) {
        if (
          active &&
          err?.name !== "CanceledError" &&
          err?.code !== "ERR_CANCELED"
        ) {
          setError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsKey]);

  return { data, loading, error };
};

export default useFetch;
