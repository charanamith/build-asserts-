import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Search, Trash2, Truck } from 'lucide-react';

import { api } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  EQUIPMENT_STATUS,
  EQUIPMENT_TYPES,
  MANUFACTURERS,
} from '../constants.js';
import { Badge, EmptyState, Field, Loading } from '../components/ui.jsx';
import { ConfirmDialog, Modal } from '../components/Modal.jsx';
import { formatCurrency } from '../utils.js';

export default function Equipment() {
  const { can } = useAuth();
  const toast = useToast();

  const [list, setList] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const canWrite = can('ADMIN', 'STAFF');
  const canDelete = can('ADMIN');

  const load = useCallback(() => {
    api.equipment
      .list()
      .then(setList)
      .catch((err) => {
        toast.error(err.message || 'Failed to load equipment');
        setList([]);
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(dto, id) {
    setBusy(true);
    try {
      if (id) {
        await api.equipment.update(id, dto);
        toast.success('Equipment updated');
      } else {
        await api.equipment.create(dto);
        toast.success('Equipment added to fleet');
      }
      setModal(null);
      load();
      return null;
    } catch (err) {
      if (err.fields) return err.fields;
      toast.error(err.message);
      return { _: err.message };
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.equipment.remove(confirmDelete.id);
      toast.success(`Removed ${confirmDelete.name}`);
      setConfirmDelete(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  if (list === null) return <Loading label="Loading equipment fleet…" />;

  const filtered = list.filter((e) => {
    if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [e.name, e.type, e.manufacturer, e.modelCode, e.location]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Equipment</h2>
          <p>{list.length} machines in catalog</p>
        </div>
        {canWrite && (
          <div className="page-head-actions">
            <button
              className="btn btn-primary"
              onClick={() => setModal({ mode: 'create' })}
            >
              <Plus size={16} />
              Add equipment
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={15} />
            <input
              placeholder="Search equipment by name, type or brand…"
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
            {EQUIPMENT_STATUS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No equipment matches"
            message="Adjust your filters or add a new machine."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Machine</th>
                  <th>Type</th>
                  <th>Brand</th>
                  <th>Daily rate</th>
                  <th>Location</th>
                  <th>Status</th>
                  {(canWrite || canDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="cell-title">{item.name}</div>
                      {item.modelCode && (
                        <div className="cell-sub mono">{item.modelCode}</div>
                      )}
                    </td>
                    <td>{item.type}</td>
                    <td>{item.manufacturer || '—'}</td>
                    <td className="mono">{formatCurrency(item.dailyPrice)}/day</td>
                    <td>{item.location || '—'}</td>
                    <td>
                      <Badge status={item.status} />
                    </td>
                    {(canWrite || canDelete) && (
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          {canWrite && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Edit"
                              onClick={() => setModal({ mode: 'edit', item })}
                            >
                              <Edit3 size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Delete"
                              onClick={() => setConfirmDelete(item)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <EquipmentModal
          mode={modal.mode}
          item={modal.item}
          busy={busy}
          onClose={() => setModal(null)}
          onSubmit={(dto) => handleSave(dto, modal.item?.id)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete equipment"
        message={`Remove ${confirmDelete?.name} from the fleet?`}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

function EquipmentModal({ mode, item, busy, onClose, onSubmit }) {
  const [form, setForm] = useState({
    name: item?.name || '',
    type: item?.type || EQUIPMENT_TYPES[0],
    manufacturer: item?.manufacturer || MANUFACTURERS[0],
    modelCode: item?.modelCode || '',
    dailyPrice: item?.dailyPrice ?? '',
    location: item?.location || '',
    status: item?.status || 'AVAILABLE',
  });
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((prev) => ({ ...prev, [k]: '', _: '' }));
  };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Equipment name is required';
    if (!form.dailyPrice || Number(form.dailyPrice) <= 0)
      next.dailyPrice = 'Daily price must be greater than 0';

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    const serverErr = await onSubmit({
      ...form,
      dailyPrice: Number(form.dailyPrice),
    });
    if (serverErr) setErrors(serverErr);
  }

  return (
    <Modal
      title={mode === 'edit' ? 'Edit equipment' : 'Add equipment'}
      subtitle={
        mode === 'edit'
          ? `PUT /api/equipment/${item.id}`
          : 'POST /api/equipment → 201 Created'
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" style={{ width: 14, height: 14 }} />}
            {mode === 'edit' ? 'Save changes' : 'Add machine'}
          </button>
        </>
      }
    >
      {errors._ && <div className="form-alert">{errors._}</div>}

      <form onSubmit={submit}>
        <Field label="Equipment name" required error={errors.name}>
          <input
            className={errors.name ? 'invalid' : ''}
            value={form.name}
            onChange={set('name')}
            placeholder="e.g. Caterpillar 320D Excavator"
          />
        </Field>

        <div className="form-row">
          <Field label="Type" required>
            <select value={form.type} onChange={set('type')}>
              {EQUIPMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Manufacturer">
            <select value={form.manufacturer} onChange={set('manufacturer')}>
              {MANUFACTURERS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-row">
          <Field label="Daily price (₹)" required error={errors.dailyPrice}>
            <input
              className={errors.dailyPrice ? 'invalid' : ''}
              type="number"
              min="1"
              value={form.dailyPrice}
              onChange={set('dailyPrice')}
              placeholder="e.g. 7500"
            />
          </Field>
          <Field label="Model code">
            <input
              value={form.modelCode}
              onChange={set('modelCode')}
              placeholder="CAT-320D"
            />
          </Field>
        </div>

        <div className="form-row">
          <Field label="Yard location">
            <input
              value={form.location}
              onChange={set('location')}
              placeholder="e.g. Noida Yard A"
            />
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={set('status')}>
              {EQUIPMENT_STATUS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <button type="submit" hidden aria-hidden="true" />
      </form>
    </Modal>
  );
}
