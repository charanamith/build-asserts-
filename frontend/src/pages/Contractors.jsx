import { useCallback, useEffect, useState } from 'react';
import { Edit3, HardHat, Plus, Search, Trash2 } from 'lucide-react';

import { api } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CONTRACTOR_STATUS } from '../constants.js';
import { Badge, EmptyState, Field, Loading } from '../components/ui.jsx';
import { ConfirmDialog, Modal } from '../components/Modal.jsx';

export default function Contractors() {
  const { can } = useAuth();
  const toast = useToast();

  const [list, setList] = useState(null);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null); // null | { mode: 'create' | 'edit', item?: obj }
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const canWrite = can('ADMIN', 'STAFF');
  const canDelete = can('ADMIN');

  const load = useCallback(() => {
    api.contractors
      .list()
      .then(setList)
      .catch((err) => {
        toast.error(err.message || 'Failed to load contractors');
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
        await api.contractors.update(id, dto);
        toast.success('Contractor updated');
      } else {
        await api.contractors.create(dto);
        toast.success('Contractor added');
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
      await api.contractors.remove(confirmDelete.id);
      toast.success(`Removed ${confirmDelete.name}`);
      setConfirmDelete(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  if (list === null) return <Loading label="Loading contractors…" />;

  const filtered = list.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [c.name, c.company, c.email, c.city, c.phone]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Contractors</h2>
          <p>{list.length} registered contractors</p>
        </div>
        {canWrite && (
          <div className="page-head-actions">
            <button
              className="btn btn-primary"
              onClick={() => setModal({ mode: 'create' })}
            >
              <Plus size={16} />
              Add contractor
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={15} />
            <input
              placeholder="Search contractors by name, company or city…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={HardHat}
            title="No contractors found"
            message="Try adjusting your search or add a new contractor."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>City</th>
                  <th>Status</th>
                  {(canWrite || canDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-title">{c.name}</div>
                      {c.licenseNumber && (
                        <div className="cell-sub mono">{c.licenseNumber}</div>
                      )}
                    </td>
                    <td>{c.company}</td>
                    <td>
                      <div>{c.email}</div>
                      <div className="cell-sub">{c.phone}</div>
                    </td>
                    <td>{c.city || '—'}</td>
                    <td>
                      <Badge status={c.status} />
                    </td>
                    {(canWrite || canDelete) && (
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          {canWrite && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Edit"
                              onClick={() => setModal({ mode: 'edit', item: c })}
                            >
                              <Edit3 size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              title="Delete"
                              onClick={() => setConfirmDelete(c)}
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
        <ContractorModal
          mode={modal.mode}
          item={modal.item}
          busy={busy}
          onClose={() => setModal(null)}
          onSubmit={(dto) => handleSave(dto, modal.item?.id)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete contractor"
        message={`Remove ${confirmDelete?.name} (${confirmDelete?.company})?`}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

function ContractorModal({ mode, item, busy, onClose, onSubmit }) {
  const [form, setForm] = useState({
    name: item?.name || '',
    company: item?.company || '',
    email: item?.email || '',
    phone: item?.phone || '',
    licenseNumber: item?.licenseNumber || '',
    city: item?.city || '',
    status: item?.status || 'ACTIVE',
  });
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((prev) => ({ ...prev, [k]: '', _: '' }));
  };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required';
    if (!form.company.trim()) next.company = 'Company is required';
    if (!form.email.trim()) next.email = 'Email is required';
    if (!form.phone.trim()) next.phone = 'Phone is required';

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    const serverErr = await onSubmit(form);
    if (serverErr) setErrors(serverErr);
  }

  return (
    <Modal
      title={mode === 'edit' ? 'Edit contractor' : 'New contractor'}
      subtitle={
        mode === 'edit'
          ? `PUT /api/contractors/${item.id}`
          : 'POST /api/contractors → 201 Created'
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" style={{ width: 14, height: 14 }} />}
            {mode === 'edit' ? 'Save changes' : 'Create contractor'}
          </button>
        </>
      }
    >
      {errors._ && <div className="form-alert">{errors._}</div>}

      <form onSubmit={submit}>
        <div className="form-row">
          <Field label="Contact name" required error={errors.name}>
            <input
              className={errors.name ? 'invalid' : ''}
              value={form.name}
              onChange={set('name')}
              placeholder="e.g. Rajesh Kumar"
            />
          </Field>
          <Field label="Company name" required error={errors.company}>
            <input
              className={errors.company ? 'invalid' : ''}
              value={form.company}
              onChange={set('company')}
              placeholder="e.g. Apex Infra"
            />
          </Field>
        </div>

        <div className="form-row">
          <Field label="Email" required error={errors.email}>
            <input
              className={errors.email ? 'invalid' : ''}
              type="email"
              value={form.email}
              onChange={set('email')}
              placeholder="name@company.in"
            />
          </Field>
          <Field label="Phone" required error={errors.phone}>
            <input
              className={errors.phone ? 'invalid' : ''}
              value={form.phone}
              onChange={set('phone')}
              placeholder="+91 98765 43210"
            />
          </Field>
        </div>

        <div className="form-row">
          <Field label="License number" error={errors.licenseNumber}>
            <input
              value={form.licenseNumber}
              onChange={set('licenseNumber')}
              placeholder="LIC-2026-XXXX"
            />
          </Field>
          <Field label="City" error={errors.city}>
            <input
              value={form.city}
              onChange={set('city')}
              placeholder="e.g. Bengaluru"
            />
          </Field>
        </div>

        {mode === 'edit' && (
          <Field label="Status">
            <select value={form.status} onChange={set('status')}>
              {CONTRACTOR_STATUS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        )}

        <button type="submit" hidden aria-hidden="true" />
      </form>
    </Modal>
  );
}
