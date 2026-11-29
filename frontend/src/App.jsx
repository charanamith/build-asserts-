import { Navigate, Route, Routes } from 'react-router-dom';

import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Contractors from './pages/Contractors.jsx';
import Equipment from './pages/Equipment.jsx';
import Rentals from './pages/Rentals.jsx';
import Dispatch from './pages/Dispatch.jsx';

function RequireAuth({ children }) {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/contractors" element={<Contractors />} />
        <Route path="/equipment" element={<Equipment />} />
        <Route path="/rentals" element={<Rentals />} />
        <Route path="/dispatch" element={<Dispatch />} />
      </Route>

      <Route
        path="*"
        element={
          <div className="empty">
            <h4>404 — Page not found</h4>
            <p>The page you requested does not exist.</p>
            <button
              className="btn btn-primary"
              onClick={() => (window.location.href = '/dashboard')}
            >
              Back to dashboard
            </button>
          </div>
        }
      />
    </Routes>
  );
}
