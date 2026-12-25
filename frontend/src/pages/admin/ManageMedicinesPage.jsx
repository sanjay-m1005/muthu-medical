import { useEffect, useState } from 'react';
import { Search, Pencil, Trash2, Save, X, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  deleteMedicine,
  fetchCategories,
  fetchStorageBoxes,
  searchMedicines,
  updateMedicine,
} from '../../services/inventoryService';
import CombinationAutocomplete from '../../components/CombinationAutocomplete';
import BrandAutocomplete from '../../components/BrandAutocomplete';
import './admin.css';

export default function ManageMedicinesPage({ dataVersion, onDataChanged }) {
  const [query, setQuery] = useState('');
  const [boxes, setBoxes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    Promise.all([fetchStorageBoxes(), fetchCategories()])
      .then(([b, c]) => {
        if (active) {
          setBoxes(b);
          setCategories(c);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      searchMedicines(query, '', 200)
        .then((res) => {
          if (active) setItems(res || []);
        })
        .catch(() => {
          if (active) setItems([]);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, dataVersion]);

  async function handleSaveEdit(e) {
    e.preventDefault();
    const res = await updateMedicine(editing.medicineId, editing);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    setEditing(null);
    await onDataChanged();
    setMsg({ type: 'success', text: `Updated "${res.medicine.medicineName}".` });
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete medicine entry "${item.medicineName}"?`)) return;
    const res = await deleteMedicine(item.medicineId);
    if (res.ok) {
      await onDataChanged();
      setMsg({ type: 'success', text: `Deleted "${item.medicineName}".` });
    } else {
      setMsg({ type: 'error', text: res.error });
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Medicines / Table Entries</h1>
          <p className="page-subtitle">
            Search, edit details, move between storage boxes, or remove individual entries in SQL Server
          </p>
        </div>
      </div>

      {msg.text && (
        <div
          className={`alert alert-${msg.type === 'error' ? 'error' : 'success'}`}
          style={{ marginBottom: 16 }}
        >
          {msg.type === 'error' ? (
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
          ) : (
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="card" style={{ padding: 16, marginBottom: 18 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={18}
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: 42 }}
            placeholder="Search by medicine, box name, composition, or brand..."
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
          />
        </div>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Medicine Name</th>
              <th>Storage Box</th>
              <th>Category</th>
              <th>Brand</th>
              <th>Composition</th>
              <th>Qty</th>
              <th style={{ width: 140 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                  No matching medicine entries found.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.medicineId}>
                  <td><strong>{item.medicineName}</strong></td>
                  <td><span className="badge">{item.boxName}</span></td>
                  <td>{item.categoryName}</td>
                  <td>{item.brandName || '—'}</td>
                  <td>{item.combination || '—'}</td>
                  <td>{item.quantity || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditing({ ...item })}
                        title="Edit medicine"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                        onClick={() => handleDelete(item)}
                        title="Delete medicine"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 640, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: '1.2rem' }}>Edit Medicine Entry</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setEditing(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-grid-2">
                <div className="field">
                  <label>Medicine / Table Name *</label>
                  <input
                    className="input"
                    value={editing.medicineName}
                    onChange={(e) => setEditing({ ...editing, medicineName: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="field">
                  <label>Storage Box</label>
                  <select
                    className="select"
                    value={editing.boxId}
                    onChange={(e) => setEditing({ ...editing, boxId: e.target.value })}
                  >
                    {boxes.map((b) => (
                      <option key={b.boxId} value={b.boxId}>
                        {b.boxName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>Category</label>
                  <select
                    className="select"
                    value={editing.categoryId}
                    onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Brand Name</label>
                  <BrandAutocomplete
                    value={editing.brandName || ''}
                    onChange={(next) => setEditing({ ...editing, brandName: next })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>Combination / Composition</label>
                  <CombinationAutocomplete
                    value={editing.combination || ''}
                    onChange={(next) => setEditing({ ...editing, combination: next })}
                  />
                </div>
                <div className="field">
                  <label>Quantity</label>
                  <input
                    className="input"
                    value={editing.quantity || ''}
                    onChange={(e) => setEditing({ ...editing, quantity: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Purpose</label>
                <input
                  className="input"
                  value={editing.purpose || ''}
                  onChange={(e) => setEditing({ ...editing, purpose: e.target.value.toUpperCase() })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  <Save size={16} />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
