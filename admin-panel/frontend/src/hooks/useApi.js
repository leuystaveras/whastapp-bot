import { useState, useEffect } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export function useApi(path, { method = 'get', body = null, immediate = true } = {}) {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);

  const execute = async (override = {}) => {
    setLoading(true);
    setError(null);
    try {
      const response = await client.request({
        url: path,
        method: override.method || method,
        data: override.body || body,
        headers: { Authorization: token ? `Bearer ${token}` : undefined }
      });
      setData(response.data);
      setLoading(false);
      return response.data;
    } catch (err) {
      setError(err);
      setLoading(false);
      throw err;
    }
  };

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [path]);

  return { data, loading, error, execute };
}
