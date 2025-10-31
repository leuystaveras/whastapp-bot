import React, { useEffect, useState } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Dashboard() {
  const { token } = useAuth();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadStatus() {
      setLoading(true);
      try {
        const response = await client.get('/status', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStatus(response.data);
        setLoading(false);
      } catch (err) {
        setError('Failed to load status');
        setLoading(false);
      }
    }
    loadStatus();
  }, [token]);

  if (loading) return <p>Loading status...</p>;
  if (error) return <p>{error}</p>;

  return (
    <div>
      <div className="card">
        <h2>Services</h2>
        <p>Bot status: {status?.bot?.status === 'ok' ? '🟢 Online' : '🔴 Offline'}</p>
        <p>AI samples tracked: {status?.ai?.samples_tracked}</p>
      </div>
      <div className="card">
        <h2>Configuration</h2>
        <pre>{JSON.stringify(status?.config, null, 2)}</pre>
      </div>
    </div>
  );
}
