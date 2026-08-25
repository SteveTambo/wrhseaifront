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
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await makeRequest.get(url, { params });
        setData(res.data.data);
      } catch (err) {
        setError(true);
      }
      setLoading(false);
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsKey]);

  return { data, loading, error };
};

export default useFetch;
