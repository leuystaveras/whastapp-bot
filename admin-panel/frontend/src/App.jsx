import React, { useState } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import Logs from './pages/Logs.jsx';
import Rules from './pages/Rules.jsx';
import Training from './pages/Training.jsx';
import Admins from './pages/Admins.jsx';
import Login from './pages/Login.jsx';
import { AuthContextProvider, useAuth } from './auth/AuthContext.jsx';

function ProtectedLayout() {
  const { token, logout, role } = useAuth();
  const navigate = useNavigate();

  if (!token) {
    return <Login />;
  }

  return (
    <div className="layout">
      <header>
        <div>
          <strong>WhatsApp Moderation Dashboard</strong>
        </div>
        <nav>
          <ul>
            <li>
              <NavLink to="/" end>
                Status
              </NavLink>
            </li>
            <li>
              <NavLink to="/logs">Logs</NavLink>
            </li>
            <li>
              <NavLink to="/rules">Rules</NavLink>
            </li>
            <li>
              <NavLink to="/training">Training</NavLink>
            </li>
            {role === 'superadmin' && (
              <li>
                <NavLink to="/admins">Admins</NavLink>
              </li>
            )}
          </ul>
        </nav>
        <button onClick={() => logout()}>Logout</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/training" element={<Training />} />
          <Route path="/admins" element={<Admins />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthContextProvider>
      <Routes>
        <Route path="/*" element={<ProtectedLayout />} />
      </Routes>
    </AuthContextProvider>
  );
}
