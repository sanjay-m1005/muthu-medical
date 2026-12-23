import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import {
  addCategory,
  deleteCategorySafe,
  fetchCategories,
  updateCategory,
} from '../../services/inventoryService';
import './admin.css';

export default function ManageCategoriesPage({ dataVersion, onDataChanged }) {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingName, setEditingName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignId, setReassignId] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  async function handleAdd(e) {
    e.preventDefault();
    const res = await addCategory(newName);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    setNewName('');
    await onDataChanged();
    setMsg({ type: 'success', text: `Added category "${res.category.name}".` });
  }

  async function handleSaveRename(id) {
    const res = await updateCategory(id, editingName);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    setEditingId('');
    setEditingName('');
    await onDataChanged();
    setMsg({ type: 'success', text: `Renamed category to "${res.category.name}".` });
  }

  function openDeleteModal(cat) {
    const other = categories.find((c) => c.id !== cat.id);
    setReassignId(other?.id || '');
    setDeleteTarget(cat);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const res = await deleteCategorySafe(deleteTarget.id, reassignId);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    setDeleteTarget(null);
    await onDataChanged();
    setMsg({
      type: 'success',
      text:
        res.reassignedCount > 0
          ? `Deleted "${deleteTarget.name}" and safely reassigned ${res.reassignedCount} medicine(s).`
          : `Deleted category "${deleteTarget.name}".`,
    });
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Categories</h1>
          <p className="page-subtitle">
            Add, rename, check product counts, or safely delete categories in SQL Server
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

      <form
        onSubmit={handleAdd}
        className="card admin-section-card"
        style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}
      >
        <div className="field" style={{ flex: 1, minWidth: 220 }}>
          <label htmlFor="new-category-name">New Category Name</label>
          <input
            id="new-category-name"
            type="text"
            className="input"
            placeholder="e.g., Herbal Care"
            value={newName}
            onChange={(e) => setNewName(e.target.value.toUpperCase())}
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ height: 42 }}>
          <Plus size={17} />
          <span>Add Category</span>
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {categories.map((cat) => (
          <div key={cat.id} className="category-manage-row">
            <div className="category-manage-left">
              <img src={cat.imagePath} alt={cat.name} className="category-mini-img" />
              {editingId === cat.id ? (
                <input
                  className="input"
                  style={{ maxWidth: 280 }}
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value.toUpperCase())}
                  autoFocus
                />
              ) : (
                <strong>{cat.name}</strong>
              )}
              <span className="badge">{cat.count} items</span>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {editingId === cat.id ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleSaveRename(cat.id)}
                  >
                    <Save size={14} />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingId('')}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEditingId(cat.id);
                      setEditingName(cat.name);
                    }}
                  >
                    <Pencil size={14} />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                    onClick={() => openDeleteModal(cat)}
                  >
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 460, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--danger)' }}>
                <AlertTriangle size={22} />
                <h2 style={{ fontSize: '1.12rem', color: 'var(--danger)' }}>Delete Category</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>

            {deleteTarget.count > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong>{deleteTarget.name}</strong> contains{' '}
                  <strong>{deleteTarget.count}</strong> medicine(s). Choose a replacement category so no records are lost:
                </p>
                <div className="field">
                  <label>Move Medicines To</label>
                  <select
                    className="select"
                    value={reassignId}
                    onChange={(e) => setReassignId(e.target.value)}
                  >
                    {categories
                      .filter((c) => c.id !== deleteTarget.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>
                Delete empty category <strong>{deleteTarget.name}</strong>?
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDelete}>
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
