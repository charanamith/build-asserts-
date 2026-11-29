import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, Route, Search } from 'lucide-react';

import { api } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DISPATCH_STATUS, SITE_LOCATIONS } from '../constants.js';
import { Badge, EmptyState, Field, Loading } from '../components/ui.jsx';
import { Modal } from '../components/Modal.jsx';
import { formatDateTime } from '../utils.js';

const NEXT_STATE = {
  PENDING: { status: 'APPROVED', label: 'Approve' },
  APPROVED: { status: 'IN_TRANSIT', label: 'Start transit' },
  IN_TRANSIT: { status: 'DELIVERED', label: 'Mark delivered' },
  DELIVERED: { status: 'RETURNED', label: 'Complete return' },
};

const STEPS = ['PENDING', 'APPROVED', 'IN_TRANSIT', 'DELIVERED', 'RETURNED'];

export default function Dispatch() {
  const { can } = useAuth();
  const toast = useToast();

  const [list, setList] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const canManage = can('ADMIN', 'STAFF');

  const load = useCallback(() => {
    api.dispatches
      .list()
      .then(setList)
      .catch((err) => {
        toast.error(err.message || 'Failed to load dispatches');
        setList([]);
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdvance(item, nextStatus) {
    setBusy(true);
    try {
      const updated =
        nextStatus === 'RETURNED'
          ? await api.dispatches.completeReturn(item.id)
          : await api.dispatches.updateStatus(item.id, nextStatus);
      toast.success(`Dispatch #${item.id} → ${updated.status}`);
      if (selected?.id === item.id) setSelected(updated);
      load();
    } catch (err) {
      toast.error(err.message || 'Status transition failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(dto) {
    setBusy(true);
    try {
      const created = await api.dispatches.create(dto);
      toast.success(`Dispatch #${created.id} created (PENDING)`);
      setShowCreate(false);
      load();
      return null;
    } catch (err) {
      if (err.fields) return err.fields;
      return { _: err.message || 'Failed to create dispatch' };
    } finally {
      setBusy(false);
    }
  }

  if (list === null) return <Loading label="Loading dispatches…" />;

  const filtered = list.filter((d) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [d.equipmentName, d.contractorName, d.siteLocation, String(d.id)]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Dispatches</h2>
          <p>{list.length} dispatch orders</p>
        </div>
        {canManage && (
          <div className="page-head-actions">
            <button
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} />
              New dispatch
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={15} />
            <input
              placeholder="Search by equipment, contractor or site…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            style={{ width: 170 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All stages</option>
            {DISPATCH_STATUS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Route}
            title="No dispatches found"
            message="Create a dispatch order for an ongoing rental."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Equipment</th>
                  <th>Contractor</th>
                  <th>Site location</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => {
                  const next = NEXT_STATE[d.status];
                  return (
                    <tr key={d.id}>
                      <td className="mono">#{d.id}</td>
                      <td>
                        <div className="cell-title">{d.equipmentName}</div>
                        <div className="cell-sub mono">Rental #{d.rentalId}</div>
                      </td>
                      <td>{d.contractorName}</td>
                      <td>{d.siteLocation}</td>
                      <td>
                        <Badge status={d.status} />
                      </td>
                      <td className="cell-sub">{formatDateTime(d.updatedAt)}</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Details"
                            onClick={() => setSelected(d)}
                          >
                            <Eye size={14} />
                          </button>
                          {canManage && next && (
                            <button
                              className="btn btn-dark btn-sm"
                              disabled={busy}
                              onClick={() => handleAdvance(d, next.status)}
                            >
                              {next.label}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <NewDispatchModal
          busy={busy}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      )}

      {selected && (
        <DispatchDetailModal
          item={selected}
          busy={busy}
          canManage={canManage}
          onClose={() => setSelected(null)}
          onAdvance={(nextStatus) => handleAdvance(selected, nextStatus)}
        />
      )}
    </div>
  );
}

function DispatchDetailModal({ item, busy, canManage, onClose, onAdvance }) {
  const next = NEXT_STATE[item.status];
  const currentIdx = STEPS.indexOf(item.status);

  return (
    <Modal
      title={`Dispatch #${item.id}`}
      subtitle={`Rental #${item.rentalId}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Close
          </button>
          {canManage && next && (
            <button
              className="btn btn-dark"
              onClick={() => onAdvance(next.status)}
              disabled={busy}
            >
              {busy && <span className="spinner" style={{ width: 14, height: 14 }} />}
              {next.label}
            </button>
          )}
        </>
      }
    >
      <div className="stepper">
        {STEPS.map((st, idx) => {
          const state =
            idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : '';
          return (
            <div key={st} className={`step ${state}`}>
              <div className="step-dot">{idx < currentIdx ? '✓' : idx + 1}</div>
              <div className="step-label">{st.replace('_', ' ')}</div>
            </div>
          );
        })}
      </div>

      <dl className="detail-grid" style={{ marginTop: 20 }}>
        <dt>Equipment</dt>
        <dd>{item.equipmentName}</dd>
        <dt>Contractor</dt>
        <dd>{item.contractorName}</dd>
        <dt>Site location</dt>
        <dd>{item.siteLocation}</dd>
        <dt>Status</dt>
        <dd>
          <Badge status={item.status} />
        </dd>
        <dt>Created</dt>
        <dd>{formatDateTime(item.createdAt)}</dd>
        <dt>Last update</dt>
        <dd>{formatDateTime(item.updatedAt)}</dd>
        {item.notes && (
          <>
            <dt>Notes</dt>
            <dd style={{ fontWeight: 400 }}>{item.notes}</dd>
          </>
        )}
      </dl>
    </Modal>
  );
}

function NewDispatchModal({ busy, onClose, onSubmit }) {
  const toast = useToast();
  const [rentals, setRentals] = useState(null);
  const [form, setForm] = useState({
    rentalId: '',
    siteLocation: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    api.rentals
      .list()
      .then((list) => {
        if (active) setRentals(list.filter((r) => r.status === 'ONGOING'));
      })
      .catch((err) => {
        toast.error(err.message);
        if (active) setRentals([]);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((prev) => ({ ...prev, [k]: '', _: '' }));
  };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.rentalId) next.rentalId = 'Select a rental booking';
    if (!form.siteLocation.trim())
      next.siteLocation = 'Site location is required';

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const serverErr = await onSubmit({
      rentalId: Number(form.rentalId),
      siteLocation: form.siteLocation.trim(),
      notes: form.notes.trim(),
    });
    if (serverErr) setErrors(serverErr);
  }

  if (rentals === null) {
    return (
      <Modal title="New dispatch" onClose={onClose}>
        <Loading label="Loading ongoing rental bookings…" />
      </Modal>
    );
  }

  return (
    <Modal
      title="New dispatch"
      subtitle="POST /api/dispatch → 201 Created · starts as PENDING"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" style={{ width: 14, height: 14 }} />}
            Create dispatch
          </button>
        </>
      }
    >
      {errors._ && <div className="form-alert">{errors._}</div>}

      <form onSubmit={submit}>
        <Field label="Rental booking" required error={errors.rentalId}>
          <select
            className={errors.rentalId ? 'invalid' : ''}
            value={form.rentalId}
            onChange={set('rentalId')}
          >
            <option value="">Select an active rental…</option>
            {rentals.map((r) => (
              <option key={r.id} value={r.id}>
                #{r.id} — {r.equipmentName} · {r.contractorName}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Construction site" required error={errors.siteLocation}>
          <input
            className={errors.siteLocation ? 'invalid' : ''}
            list="site-suggestions"
            value={form.siteLocation}
            onChange={set('siteLocation')}
            placeholder="e.g. Sector 62, Noida"
          />
          <datalist id="site-suggestions">
            {SITE_LOCATIONS.map((loc) => (
              <option key={loc} value={loc} />
            ))}
          </datalist>
        </Field>

        <Field label="Notes" hint="Optional instructions for the driver or site supervisor.">
          <textarea
            value={form.notes}
            onChange={set('notes')}
            placeholder="Deliver before 10 AM, gate 2…"
          />
        </Field>

        <button type="submit" hidden aria-hidden="true" />
      </form>
    </Modal>
  );
}
