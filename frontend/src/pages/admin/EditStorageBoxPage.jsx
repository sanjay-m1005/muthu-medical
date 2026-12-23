import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  UploadCloud,
  Save,
  Plus,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  addMedicineToBox,
  deleteMedicine,
  fetchCategories,
  fetchStorageBoxDetail,
  fetchStorageBoxes,
  resolveImageUrl,
  updateMedicine,
  updateStorageBox,
} from '../../services/inventoryService';
import { compressBoxImage, formatFileSize } from '../../utils/imageCompressor';
import './admin.css';

export default function EditStorageBoxPage({ dataVersion, onDataChanged }) {
  const [boxes, setBoxes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeBox, setActiveBox] = useState(null);
  const [editBoxName, setEditBoxName] = useState('');
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImageStats, setEditImageStats] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSavingBox, setIsSavingBox] = useState(false);
  const [editPreviewUrl, setEditPreviewUrl] = useState('');
  const [medDrafts, setMedDrafts] = useState({});
  const [newMed, setNewMed] = useState({
    medicineName: '',
    categoryId: '',
    combination: '',
    brandName: '',
    purpose: '',
    quantity: '',
  });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadBoxes = useCallback(async () => {
    try {
      const [b, c] = await Promise.all([
        fetchStorageBoxes(searchTerm),
        fetchCategories(),
      ]);
      setBoxes(b);
      setCategories(c);
      setNewMed((prev) =>
        prev.categoryId ? prev : { ...prev, categoryId: c[0]?.id || '' }
      );
    } catch {
      // handled silently
    }
  }, [searchTerm]);

  useEffect(() => {
    loadBoxes();
  }, [loadBoxes, dataVersion]);

  useEffect(() => {
    return () => {
      if (editPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(editPreviewUrl);
    };
  }, [editPreviewUrl]);

  async function openBox(boxId, { preserveDraftBox = false } = {}) {
    setMsg({ type: '', text: '' });
    try {
      const detail = await fetchStorageBoxDetail(boxId);
      setActiveBox(detail);
      if (!preserveDraftBox) {
        setEditBoxName(detail.boxName);
        setEditImageFile(null);
        setEditImageStats(null);
        setEditPreviewUrl(resolveImageUrl(detail.boxImagePath));
      }
      const drafts = {};
      for (const m of detail.medicines || []) drafts[m.medicineId] = { ...m };
      setMedDrafts(drafts);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleReplacePhoto(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setIsCompressing(true);
    try {
      const result = await compressBoxImage(rawFile);
      if (editPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(editPreviewUrl);
      setEditImageFile(result.file);
      setEditImageStats(result);
      setEditPreviewUrl(URL.createObjectURL(result.file));
      const sizeText = `Original: ${formatFileSize(result.originalSizeBytes)} → Ready: ${formatFileSize(result.compressedSizeBytes)}`;
      setMsg({
        type: result.warning ? 'error' : 'info',
        text: result.warning
          ? `${sizeText}. ${result.warning} Click "Save Box Changes" to update all medicines linked to this box.`
          : `New box photo optimized (${sizeText}). Click "Save Box Changes" to upload to Cloudinary and update all medicines linked to this box.`,
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not process the selected image.' });
    } finally {
      setIsCompressing(false);
    }
  }

  async function handleSaveBoxChanges() {
    if (!activeBox) return;
    setIsSavingBox(true);
    const res = await updateStorageBox(activeBox.boxId, {
      boxName: editBoxName,
      imageFile: editImageFile,
      originalFileSizeBytes: editImageStats?.originalSizeBytes ?? editImageFile?.size ?? null,
    });
    setIsSavingBox(false);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    await onDataChanged();
    await openBox(activeBox.boxId);
    setMsg({
      type: 'success',
      text: `Updated "${res.box.boxName}"! All medicines in this box now display the updated name & photo.`,
    });
  }

  function handleDraftChange(medId, field, value) {
    const nextValue = field === 'categoryId' ? value : value.toUpperCase();
    setMedDrafts((prev) => ({
      ...prev,
      [medId]: { ...prev[medId], [field]: nextValue },
    }));
  }

  async function handleSaveMedicine(medId) {
    const draft = medDrafts[medId];
    if (!draft) return;
    const res = await updateMedicine(medId, draft);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    await onDataChanged();
    await openBox(activeBox.boxId, { preserveDraftBox: true });
    setMsg({ type: 'success', text: `Saved changes to "${res.medicine.medicineName}".` });
  }

  async function handleDeleteMed(med) {
    if (!window.confirm(`Remove "${med.medicineName}" from ${activeBox.boxName}?`)) return;
    const res = await deleteMedicine(med.medicineId);
    if (res.ok) {
      await onDataChanged();
      await openBox(activeBox.boxId, { preserveDraftBox: true });
      setMsg({ type: 'success', text: `Removed "${med.medicineName}" from box.` });
    } else {
      setMsg({ type: 'error', text: res.error });
    }
  }

  async function handleAddMedToExistingBox(e) {
    e.preventDefault();
    const res = await addMedicineToBox(activeBox.boxId, newMed);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error });
      return;
    }
    setNewMed({
      medicineName: '',
      categoryId: categories[0]?.id || '',
      combination: '',
      brandName: '',
      purpose: '',
      quantity: '',
    });
    await onDataChanged();
    await openBox(activeBox.boxId, { preserveDraftBox: true });
    setMsg({
      type: 'success',
      text: `Added "${res.medicine.medicineName}" to ${activeBox.boxName}!`,
    });
  }

  if (activeBox) {
    const boxMedicines = activeBox.medicines || [];
    return (
      <div>
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setActiveBox(null);
                setMsg({ type: '', text: '' });
              }}
            >
              <ArrowLeft size={17} />
              <span>All Boxes</span>
            </button>
            <div>
              <h1 className="page-title">Edit: {activeBox.boxName}</h1>
              <p className="page-subtitle">
                Replacing the box photo updates all {boxMedicines.length} medicine(s) in this box
              </p>
            </div>
          </div>
        </div>

        {msg.text && (
          <div
            className={`alert alert-${msg.type === 'error' ? 'error' : msg.type === 'info' ? 'info' : 'success'}`}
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

        <section className="card admin-section-card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>Box Details &amp; Photograph</h2>
          <div className="box-top-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label>Storage Box Name</label>
                <input
                  type="text"
                  className="input"
                  value={editBoxName}
                  onChange={(e) => setEditBoxName(e.target.value.toUpperCase())}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ alignSelf: 'flex-start' }}
                disabled={isSavingBox || isCompressing}
                onClick={handleSaveBoxChanges}
              >
                <Save size={17} />
                <span>{isSavingBox ? 'Saving...' : isCompressing ? 'Compressing...' : 'Save Box Changes'}</span>
              </button>
            </div>

            <div>
              <input
                type="file"
                accept="image/*"
                id="replace-box-photo"
                style={{ display: 'none' }}
                onChange={handleReplacePhoto}
              />
              <label htmlFor="replace-box-photo" className="upload-dropzone">
                <img src={editPreviewUrl} alt={editBoxName} className="upload-preview-img" />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--primary-dark)', fontSize: '0.86rem' }}>
                  <UploadCloud size={16} />
                  Click to Replace Box Photo
                </span>
              </label>
            </div>
          </div>
        </section>

        <section className="card admin-section-card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>
            Add Another Medicine to {activeBox.boxName}
          </h2>
          <form onSubmit={handleAddMedToExistingBox}>
            <div className="form-grid-3" style={{ marginBottom: 12 }}>
              <div className="field">
                <label>Medicine / Table Name *</label>
                <input
                  type="text"
                  className="input"
                  value={newMed.medicineName}
                  onChange={(e) => setNewMed({ ...newMed, medicineName: e.target.value.toUpperCase() })}
                  placeholder="Medicine name"
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={newMed.categoryId}
                  onChange={(e) => setNewMed({ ...newMed, categoryId: e.target.value })}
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
                <input
                  type="text"
                  className="input"
                  value={newMed.brandName}
                  onChange={(e) => setNewMed({ ...newMed, brandName: e.target.value.toUpperCase() })}
                />
              </div>
            </div>
            <div className="form-grid-3" style={{ marginBottom: 14 }}>
              <div className="field">
                <label>Combination</label>
                <input
                  type="text"
                  className="input"
                  value={newMed.combination}
                  onChange={(e) => setNewMed({ ...newMed, combination: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="field">
                <label>Purpose</label>
                <input
                  type="text"
                  className="input"
                  value={newMed.purpose}
                  onChange={(e) => setNewMed({ ...newMed, purpose: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="field">
                <label>Quantity</label>
                <input
                  type="text"
                  className="input"
                  value={newMed.quantity}
                  onChange={(e) => setNewMed({ ...newMed, quantity: e.target.value.toUpperCase() })}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-accent">
              <Plus size={17} />
              <span>Add Medicine to Box</span>
            </button>
          </form>
        </section>

        <section className="card admin-section-card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: 14 }}>
            Medicines Inside This Box ({boxMedicines.length})
          </h2>
          {boxMedicines.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No medicines in this box yet.</p>
          ) : (
            boxMedicines.map((med) => {
              const draft = medDrafts[med.medicineId] || med;
              return (
                <div key={med.medicineId} className="entry-card">
                  <div className="entry-card-header">
                    <span className="entry-card-title">{med.medicineName}</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleSaveMedicine(med.medicineId)}
                      >
                        <Save size={14} />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteMed(med)}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                  <div className="form-grid-3" style={{ marginBottom: 10 }}>
                    <div className="field">
                      <label>Medicine Name</label>
                      <input
                        className="input"
                        value={draft.medicineName}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'medicineName', e.target.value)
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Category</label>
                      <select
                        className="select"
                        value={draft.categoryId}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'categoryId', e.target.value)
                        }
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
                      <input
                        className="input"
                        value={draft.brandName || ''}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'brandName', e.target.value)
                        }
                      />
                    </div>
                  </div>
                  <div className="form-grid-3">
                    <div className="field">
                      <label>Combination</label>
                      <input
                        className="input"
                        value={draft.combination || ''}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'combination', e.target.value)
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Purpose</label>
                      <input
                        className="input"
                        value={draft.purpose || ''}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'purpose', e.target.value)
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Quantity</label>
                      <input
                        className="input"
                        value={draft.quantity || ''}
                        onChange={(e) =>
                          handleDraftChange(med.medicineId, 'quantity', e.target.value)
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Storage Box</h1>
          <p className="page-subtitle">
            Search and select a storage box to rename it, replace its photo, or edit its medicines
          </p>
        </div>
      </div>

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

      <div className="box-list-grid">
        {boxes.map((box) => (
          <button
            key={box.boxId}
            type="button"
            className="box-select-card"
            onClick={() => openBox(box.boxId)}
          >
            <img src={resolveImageUrl(box.boxImagePath)} alt={box.boxName} className="box-thumb" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <strong style={{ fontSize: '1.02rem' }}>{box.boxName}</strong>
              <span className="badge">{box.medicineCount} meds</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
