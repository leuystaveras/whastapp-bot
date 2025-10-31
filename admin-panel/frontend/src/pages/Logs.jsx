import React, { useEffect, useState } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Logs() {
  const { token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    async function loadLogs() {
      const response = await client.get('/logs', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLogs(response.data.logs || []);
    }
    loadLogs();
  }, [token]);

  const filtered = filter === 'all' ? logs : logs.filter((log) => log.trigger_type?.includes(filter));

  return (
    <div className="card">
      <h2>Moderation Logs</h2>
      <label>Filter</label>
      <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">All</option>
        <option value="spam">Spam</option>
        <option value="harassment">Harassment</option>
        <option value="invite_link">Invite Links</option>
      </select>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>User</th>
            <th>Action</th>
            <th>Trigger</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((log, index) => (
            <tr key={index}>
              <td>{log.timestamp}</td>
              <td>{log.userId}</td>
              <td>{log.action_taken}</td>
              <td>{log.trigger_type}</td>
              <td>{log.text?.slice(0, 50)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
