import React, { useEffect, useState } from 'react';
import client from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Admins() {
  const { token } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('moderator');

  const loadAdmins = async () => {
    const response = await client.get('/admins', { headers: { Authorization: `Bearer ${token}` } });
    setAdmins(response.data);
  };

  useEffect(() => {
    loadAdmins();
  }, [token]);

  const addAdmin = async () => {
    await client.post(
      '/admins',
      { email, password, role },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    setEmail('');
    setPassword('');
    setRole('moderator');
    loadAdmins();
  };

  const removeAdmin = async (id) => {
    await client.delete(`/admins/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    loadAdmins();
  };

  return (
    <div>
      <div className="card">
        <h2>Add Admin</h2>
        <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="superadmin">Superadmin</option>
          <option value="moderator">Moderator</option>
          <option value="analyst">Analyst</option>
        </select>
        <button onClick={addAdmin}>Add</button>
      </div>
      <div className="card">
        <h2>Existing Admins</h2>
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {admins.map((admin) => (
              <tr key={admin.id}>
                <td>{admin.email}</td>
                <td>{admin.role}</td>
                <td>
                  <button onClick={() => removeAdmin(admin.id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
