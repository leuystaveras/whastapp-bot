import React, { useEffect, useState } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Rules() {
  const { token, role } = useAuth();
  const [config, setConfig] = useState(null);
  const [groupRules, setGroupRules] = useState('');
  const [spamThreshold, setSpamThreshold] = useState(0.8);
  const [harassmentThreshold, setHarassmentThreshold] = useState(0.7);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    async function loadConfig() {
      const response = await client.get('/config', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConfig(response.data);
      setGroupRules(response.data.groupRules);
      setSpamThreshold(response.data.spamThreshold);
      setHarassmentThreshold(response.data.harassmentThreshold);
    }
    loadConfig();
  }, [token]);

  if (!config) return <p>Loading...</p>;

  const canEdit = role === 'superadmin' || role === 'moderator';

  const saveConfig = async () => {
    try {
      await client.post(
        '/config',
        {
          groupRules,
          spamThreshold: Number(spamThreshold),
          harassmentThreshold: Number(harassmentThreshold)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage('Configuration updated');
    } catch (error) {
      setMessage('Failed to update configuration');
    }
  };

  return (
    <div className="card">
      <h2>Group Rules & Thresholds</h2>
      <label>Group Rules</label>
      <textarea value={groupRules} onChange={(e) => setGroupRules(e.target.value)} rows={6} disabled={!canEdit} />
      <label>Spam Threshold</label>
      <input
        type="number"
        step="0.01"
        min="0"
        max="1"
        value={spamThreshold}
        onChange={(e) => setSpamThreshold(e.target.value)}
        disabled={!canEdit}
      />
      <label>Harassment Threshold</label>
      <input
        type="number"
        step="0.01"
        min="0"
        max="1"
        value={harassmentThreshold}
        onChange={(e) => setHarassmentThreshold(e.target.value)}
        disabled={!canEdit}
      />
      {canEdit && <button onClick={saveConfig}>Save</button>}
      {message && <p>{message}</p>}
    </div>
  );
}
