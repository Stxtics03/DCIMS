import { useState, useCallback } from "react";

/**
 * useOracleQuery — simple hook for loading Oracle API data.
 * @param {function} queryFn - API function to call
 */
export function useOracleQuery(queryFn, deps = []) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    try {
      const result = await queryFn(...args);
      setData(result?.data ?? result);
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, deps);

  return { data, loading, error, execute };
}
