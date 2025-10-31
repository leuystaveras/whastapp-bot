import React, { useEffect, useState } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Training() {
  const { token } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [text, setText] = useState('');
  const [label, setLabel] = useState('spam_financial');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    async function loadMetrics() {
      const response = await client.get('/ai/metrics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMetrics(response.data);
    }
    loadMetrics();
  }, [token]);

  const sendTeach = async () => {
    try {
      await client.post(
        '/ai/teach',
        { text, label },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage('Sample submitted');
      setText('');
    } catch (error) {
      setMessage('Failed to submit sample');
    }
  };

  return (
    <div>
      <div className="card">
        <h2>AI Metrics</h2>
        <pre>{JSON.stringify(metrics, null, 2)}</pre>
      </div>
      <div className="card">
        <h2>Teach the AI</h2>
        <label>Label</label>
        <select value={label} onChange={(e) => setLabel(e.target.value)}>
          <option value="spam_financial">Spam Financial</option>
          <option value="harassment">Harassment</option>
          <option value="allowed">Allowed</option>
        </select>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
        <button onClick={sendTeach}>Send sample</button>
        {message && <p>{message}</p>}
      </div>
    </div>
  );
}
