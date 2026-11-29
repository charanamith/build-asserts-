import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Route, ShieldCheck, Truck, Zap } from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from '../components/ui.jsx';

const DEMO_ACCOUNTS = [
  { username: 'admin', password: 'admin123', role: 'ADMIN' },
  { username: 'contractor', password: 'contractor123', role: 'CONTRACTOR' },
  { username: 'staff', password: 'staff123', role: 'STAFF' },
];

export default function Login() {
  const { login, isMock } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    setAlert('');
  };

  function validate() {
    const next = {};
    if (!form.username.trim()) next.username = 'Username is required';
    if (!form.password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e) {
    e.preventDefault();
    if (!validate()) return;

    setBusy(true);
    setAlert('');
    try {
      const session = await login(form);
      toast.success(`Welcome back, ${session.username}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setAlert(err.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(acc) {
    setForm({ username: acc.username, password: acc.password });
    setErrors({});
    setAlert('');
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="brand-row">
          <div className="brand-mark">
            <Zap size={19} strokeWidth={2.6} />
          </div>
          <div>
            <div className="brand-name">BuildAsset Logistics</div>
            <div className="brand-sub" style={{ color: '#9ca3af' }}>
              PS048 · Asset Dispatch System
            </div>
          </div>
        </div>

        <div>
          <h1>
            Rent. Dispatch.
            <br />
            <span>Build faster.</span>
          </h1>
          <p>
            One control tower for your entire construction fleet — contractors,
            equipment, rental bookings and on-site dispatch, backed by a Spring
            Boot microservices core.
          </p>
        </div>

        <div className="hero-feats">
          <div className="hero-feat">
            <ShieldCheck size={17} /> JWT authentication with role-based access
          </div>
          <div className="hero-feat">
            <Truck size={17} /> Real-time equipment availability &amp; status
          </div>
          <div className="hero-feat">
            <Route size={17} /> End-to-end dispatch tracking until return
          </div>
        </div>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <h2>Sign in</h2>
          <p>Enter your credentials to reach the operations console.</p>

          {alert && <div className="form-alert">{alert}</div>}

          <form onSubmit={submit} noValidate>
            <Field label="Username" required error={errors.username}>
              <input
                className={errors.username ? 'invalid' : ''}
                value={form.username}
                onChange={set('username')}
                placeholder="e.g. admin"
                autoComplete="username"
                autoFocus
              />
            </Field>

            <Field label="Password" required error={errors.password}>
              <input
                className={errors.password ? 'invalid' : ''}
                type="password"
                value={form.password}
                onChange={set('password')}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </Field>

            <button
              className="btn btn-primary btn-block"
              type="submit"
              disabled={busy}
              style={{ marginTop: 6, padding: '11px 15px' }}
            >
              {busy ? (
                <>
                  <span className="spinner" style={{ width: 15, height: 15 }} />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {isMock && (
            <div className="demo-box">
              <h5>
                <KeyRound size={11} style={{ verticalAlign: -1, marginRight: 5 }} />
                Demo accounts — click to fill
              </h5>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  className="demo-user"
                  onClick={() => fillDemo(acc)}
                >
                  <code>{acc.username}</code>
                  <code>{acc.password}</code>
                  <span className="role">
                    <span className="badge badge-slate badge-plain">
                      {acc.role}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
