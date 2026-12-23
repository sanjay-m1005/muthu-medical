import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  deleteMedicine,
  deleteStorageBox,
  fetchStorageBoxDetail,
  fetchStorageBoxes,
  resolveImageUrl,
} from '../../services/inventoryService';
import './admin.css';

export default function DeleteStorageBoxPage({ dataVersion, onDataChanged }) {
  const [boxDetails, setBoxDetails] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmBox, setConfirmBox] = useState(null);
  const [confirmMed, setConfirmMed] = useState(null);
  const [msg, setMsg] = useState('');

  const loadData = useCallback(async () => {
    try {
      const summaries = await fetchStorageBoxes(searchTerm);
      const details = await Promise.all(
        summaries.map((s) => fetchStorageBoxDetail(s.boxId))
      );
      setBoxDetails(details);
    } catch {
      setBoxDetails([]);
    }
  }, [searchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData, dataVersion]);

  async function handleConfirmDeleteBox() {
    if (!confirmBox) return;
    const res = await deleteStorageBox(confirmBox.boxId);
    if (res.ok) {
      setMsg(
        `Deleted storage box "${confirmBox.boxName}" and its ${res.deletedMedicines} medicine entry(s).`
      );
      setConfirmBox(null);
      await onDataChanged();
    }
  }

  async function handleConfirmDeleteMed() {
    if (!confirmMed) return;
    const res = await deleteMedicine(confirmMed.medicineId);
    if (res.ok) {
      setMsg(`Deleted medicine "${confirmMed.medicineName}".`);
      setConfirmMed(null);
      await onDataChanged();
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Delete Storage Box &amp; Medicines</h1>
          <p className="page-subtitle">
            Search a storage box to remove individual medicines or delete the entire box with confirmation
          </p>
        </div>
      </div>

      {msg && (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{msg}</span>
        </div>
      )}

      <div className="card" style={{ padding: 16, marginBottom: 20 }}>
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
            placeholder="Search storage box name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {boxDetails.map((box) => {
          const meds = box.medicines || [];
          return (
            <div key={box.boxId} className="card admin-section-card" style={{ marginBottom: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                  marginBottom: meds.length ? 14 : 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src={resolveImageUrl(box.boxImagePath)}
                    alt={box.boxName}
                    style={{
                      width: 84,
                      height: 60,
                      objectFit: 'contain',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: '#fff',
                      padding: 4,
                    }}
                  />
                  <div>
                    <h3 style={{ fontSize: '1.12rem' }}>{box.boxName}</h3>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      {meds.length} associated {meds.length === 1 ? 'medicine' : 'medicines'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirmBox({ ...box, count: meds.length })}
                >
                  <Trash2 size={16} />
                  <span>Delete Entire Box</span>
                </button>
              </div>

              {meds.length > 0 && (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Medicine Name</th>
                        <th>Brand</th>
                        <th>Combination</th>
                        <th>Qty</th>
                        <th style={{ width: 110 }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {meds.map((m) => (
                        <tr key={m.medicineId}>
                          <td><strong>{m.medicineName}</strong></td>
                          <td>{m.brandName || '—'}</td>
                          <td>{m.combination || '—'}</td>
                          <td>{m.quantity || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              onClick={() => setConfirmMed(m)}
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {confirmBox && (
        <div className="modal-backdrop" onClick={() => setConfirmBox(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 460, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--danger)' }}>
                <AlertTriangle size={22} />
                <h2 style={{ fontSize: '1.15rem', color: 'var(--danger)' }}>Confirm Box Deletion</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setConfirmBox(null)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Are you sure you want to permanently delete <strong>{confirmBox.boxName}</strong> and all{' '}
              <strong>{confirmBox.count}</strong> medicine entry(s) linked to it? Unrelated box photos will not be affected.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmBox(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDeleteBox}>
                Yes, Delete Box
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmMed && (
        <div className="modal-backdrop" onClick={() => setConfirmMed(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 430, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--danger)' }}>
                <AlertTriangle size={22} />
                <h2 style={{ fontSize: '1.12rem', color: 'var(--danger)' }}>Remove Medicine</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setConfirmMed(null)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Remove <strong>{confirmMed.medicineName}</strong>? The storage box photo and other medicines in the box will stay intact.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmMed(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDeleteMed}>
                Yes, Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
