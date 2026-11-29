import { useCallback, useEffect, useState } from 'react';
import { CalendarRange, Plus, Search, XCircle } from 'lucide-react';

import { api } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { RENTAL_STATUS } from '../constants.js';
import { Badge, EmptyState, Field, Loading } from '../components/ui.jsx';
import { ConfirmDialog, Modal } from '../components/Modal.jsx';
import {
  calcRentalDays,
  calcTotalCost,
  formatCurrency,
  formatDate,
  todayISO,
} from '../utils.js';

export default function Rentals() {
  const { can } = useAuth();
  const toast = useToast();

  const [list, setList] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const canBook = can('ADMIN', 'CONTRACTOR', 'STAFF');

  const load = useCallback(() => {
    api.rentals
      .list()
      .then(setList)
      .catch((err) => {
        toast.error(err.message || 'Failed to load rentals');
        setList([]);
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(dto) {
    setBusy(true);
    try {
      const created = await api.rentals.create(dto);
      toast.success(
        `Rental #${created.id} booked — ${created.rentalDays} days, ${formatCurrency(
          created.totalCost
        )}`
      );
      setShowCreate(false);
      load();
      return null;
    } catch (err) {
      if (err.fields) return err.fields;
      return { _: err.message || 'Could not create rental booking' };
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await api.rentals.cancel(cancelTarget.id);
      toast.info(`Rental #${cancelTarget.id} cancelled`);
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Cancel failed');
    } finally {
      setBusy(false);
    }
  }

  if (list === null) return <Loading label="Loading rental bookings…" />;

  const filtered = list.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [r.equipmentName, r.contractorName, String(r.id)]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Rental bookings</h2>
          <p>{list.length} total bookings</p>
        </div>
        {canBook && (
          <div className="page-head-actions">
            <button
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} />
              Book rental
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={15} />
            <input
              placeholder="Search by equipment, contractor or booking ID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            style={{ width: 170 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {RENTAL_STATUS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={CalendarRange}
            title="No rental bookings"
            message="Book equipment for a contractor to get started."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Equipment</th>
                  <th>Contractor</th>
                  <th>Dates</th>
                  <th>Duration</th>
                  <th>Total cost</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">#{r.id}</td>
                    <td>
                      <div className="cell-title">{r.equipmentName}</div>
                      <div className="cell-sub mono">
                        {formatCurrency(r.dailyPrice)}/day
                      </div>
                    </td>
                    <td>{r.contractorName}</td>
                    <td>
                      {formatDate(r.startDate)} → {formatDate(r.endDate)}
                    </td>
                    <td>{r.rentalDays} days</td>
                    <td className="mono">{formatCurrency(r.totalCost)}</td>
                    <td>
                      <Badge status={r.status} />
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        {r.status === 'ONGOING' && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setCancelTarget(r)}
                          >
                            <XCircle size={14} />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <RentalModal
          busy={busy}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel rental booking"
        message={`Cancel Rental #${cancelTarget?.id} for ${cancelTarget?.equipmentName}?`}
        confirmLabel="Cancel booking"
        loading={busy}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

function RentalModal({ busy, onClose, onSubmit }) {
  const toast = useToast();
  const [refs, setRefs] = useState(null);
  const [form, setForm] = useState({
    contractorId: '',
    equipmentId: '',
    startDate: todayISO(0),
    endDate: todayISO(5),
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    Promise.all([api.contractors.list(), api.equipment.list()])
      .then(([contractors, equipment]) => {
        if (active) setRefs({ contractors, equipment });
      })
      .catch((err) => {
        toast.error(err.message);
        if (active) setRefs({ contractors: [], equipment: [] });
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
    if (!form.contractorId) next.contractorId = 'Select a contractor';
    if (!form.equipmentId) next.equipmentId = 'Select equipment';
    if (!form.startDate) next.startDate = 'Start date is required';
    if (!form.endDate) next.endDate = 'End date is required';

    const days = calcRentalDays(form.startDate, form.endDate);
    if (form.startDate && form.endDate && days <= 0) {
      next.endDate = 'End date must be on or after start date';
    }

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const serverErr = await onSubmit({
      contractorId: Number(form.contractorId),
      equipmentId: Number(form.equipmentId),
      startDate: form.startDate,
      endDate: form.endDate,
    });
    if (serverErr) setErrors(serverErr);
  }

  if (!refs) {
    return (
      <Modal title="New rental booking" onClose={onClose}>
        <Loading label="Loading contractors and equipment…" />
      </Modal>
    );
  }

  const selectedEquip = refs.equipment.find(
    (e) => String(e.id) === String(form.equipmentId)
  );
  const days = calcRentalDays(form.startDate, form.endDate);
  const dailyPrice = selectedEquip ? Number(selectedEquip.dailyPrice) : 0;
  const totalCost = calcTotalCost(dailyPrice, days);

  return (
    <Modal
      title="New rental booking"
      subtitle="POST /api/rentals → 201 Created"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" style={{ width: 14, height: 14 }} />}
            Confirm booking
          </button>
        </>
      }
    >
      {errors._ && <div className="form-alert">{errors._}</div>}

      <form onSubmit={submit}>
        <Field label="Contractor" required error={errors.contractorId}>
          <select
            className={errors.contractorId ? 'invalid' : ''}
            value={form.contractorId}
            onChange={set('contractorId')}
          >
            <option value="">Select contractor…</option>
            {refs.contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.company}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Equipment" required error={errors.equipmentId}>
          <select
            className={errors.equipmentId ? 'invalid' : ''}
            value={form.equipmentId}
            onChange={set('equipmentId')}
          >
            <option value="">Select equipment…</option>
            {refs.equipment.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name} ({formatCurrency(eq.dailyPrice)}/day · {eq.status})
              </option>
            ))}
          </select>
        </Field>

        <div className="form-row">
          <Field label="Start date" required error={errors.startDate}>
            <input
              type="date"
              className={errors.startDate ? 'invalid' : ''}
              value={form.startDate}
              onChange={set('startDate')}
            />
          </Field>
          <Field label="End date" required error={errors.endDate}>
            <input
              type="date"
              className={errors.endDate ? 'invalid' : ''}
              value={form.endDate}
              onChange={set('endDate')}
            />
          </Field>
        </div>

        <div className="cost-preview">
          <div className="cost-line">
            <span>Daily price</span>
            <strong className="mono">{formatCurrency(dailyPrice)}</strong>
          </div>
          <div className="cost-line">
            <span>Rental duration</span>
            <strong>{days} days</strong>
          </div>
          <div className="cost-line total">
            <span>Total Cost = Daily Price × Rental Days</span>
            <strong className="mono">{formatCurrency(totalCost)}</strong>
          </div>
        </div>

        <button type="submit" hidden aria-hidden="true" />
      </form>
    </Modal>
  );
}
