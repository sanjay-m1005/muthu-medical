import { useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  Plus,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';
import {
  addStorageBoxWithMedicines,
  fetchCategories,
} from '../../services/inventoryService';
import { compressBoxImage, formatFileSize } from '../../utils/imageCompressor';
import CombinationAutocomplete from '../../components/CombinationAutocomplete';
import BrandAutocomplete from '../../components/BrandAutocomplete';
import './admin.css';

function createEmptyEntry(defaultCategoryId) {
  return {
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    medicineName: '',
    categoryId: defaultCategoryId,
    combination: '',
    brandName: '',
    purpose: '',
    quantity: '',
  };
}

export default function AddStorageBoxPage({ dataVersion, onDataChanged }) {
  const [categories, setCategories] = useState([]);
  const [boxName, setBoxName] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imageStats, setImageStats] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [entries, setEntries] = useState(() => [createEmptyEntry('')]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef(null);
  const lastEntryRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((cats) => {
        if (!active) return;
        setCategories(cats);
        const firstId = cats[0]?.id || '';
        setEntries((prev) =>
          prev.map((e) => (e.categoryId ? e : { ...e, categoryId: firstId }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const defaultCategoryId = categories[0]?.id || '';

  async function handleImagePick(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setError('');
    setIsCompressing(true);
    try {
      const result = await compressBoxImage(rawFile);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setImageFile(result.file);
      setImageStats(result);
      setPreviewUrl(URL.createObjectURL(result.file));
    } catch (err) {
      setError(err.message || 'Could not process the selected image.');
    } finally {
      setIsCompressing(false);
    }
  }

  function updateEntry(localId, field, value) {
    const nextValue = field === 'categoryId' ? value : value.toUpperCase();
    setEntries((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, [field]: nextValue } : item
      )
    );
    if (error) setError('');
  }

  function handleNextTable() {
    setEntries((prev) => [...prev, createEmptyEntry(defaultCategoryId)]);
    setTimeout(() => {
      lastEntryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  function handleRemoveEntry(localId) {
    setEntries((prev) => prev.filter((item) => item.localId !== localId));
  }

  async function handleSaveBox(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!boxName.trim()) {
      setError('Please enter the Storage Box Name (e.g., DOLO BOX).');
      return;
    }
    if (!imageFile) {
      setError('Please upload ONE photograph of the entire storage box.');
      return;
    }
    const invalidIdx = entries.findIndex((item) => !item.medicineName.trim());
    if (invalidIdx !== -1) {
      setError(`Please enter Medicine / Table Name for Table #${invalidIdx + 1}.`);
      return;
    }

    setIsSaving(true);
    const res = await addStorageBoxWithMedicines({
      boxName,
      imageFile,
      originalFileSizeBytes: imageStats?.originalSizeBytes ?? imageFile.size,
      medicines: entries,
    });
    setIsSaving(false);

    if (!res.ok) {
      setError(res.error || 'Could not save storage box.');
      return;
    }

    await onDataChanged();
    setSuccess(
      `Saved "${res.box.boxName}" with ${res.medicinesCount} medicine ${
        res.medicinesCount === 1 ? 'entry' : 'entries'
      } to Cloudinary & SQL Server! Ready to add your next storage box.`
    );

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setBoxName('');
    setImageFile(null);
    setImageStats(null);
    setPreviewUrl('');
    setEntries([createEmptyEntry(defaultCategoryId)]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <form onSubmit={handleSaveBox} noValidate>
      <div className="page-header">
        <div>
          <h1 className="page-title">Add Storage Box</h1>
          <p className="page-subtitle">
            One Box = One Original Photograph + Multiple Medicine Entries saved directly to SQL Server.
          </p>
        </div>
      </div>

      {success && (
        <div className="alert alert-success" style={{ marginBottom: 18 }}>
          <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 18 }}>
          <AlertCircle size={20} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <section className="card admin-section-card">
        <div className="admin-step-title">
          <span className="admin-step-num">1</span>
          <span>Storage Box Name &amp; ONE Box Photograph</span>
        </div>

        <div className="box-top-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="new-box-name">Storage Box Name *</label>
              <input
                id="new-box-name"
                type="text"
                className="input"
                placeholder="e.g., DOLO BOX"
                value={boxName}
                onChange={(e) => {
                  setBoxName(e.target.value.toUpperCase());
                  if (error) setError('');
                }}
              />
            </div>

            <div className="alert alert-info">
              <ImageIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                Upload <strong>only ONE photo</strong> of the entire storage box. It is automatically compressed (10 KB–200 KB target) while keeping medicine labels sharp, uploaded to Cloudinary, and shared by every medicine below.
              </span>
            </div>

            {isCompressing && (
              <div className="alert alert-info">
                <span>Optimizing image size while keeping medicine names clear...</span>
              </div>
            )}

            {!isCompressing && imageStats && (
              <div className={imageStats.warning ? 'alert alert-error' : 'alert alert-success'}>
                <span>
                  <strong>Original:</strong> {formatFileSize(imageStats.originalSizeBytes)}
                  {' → '}
                  <strong>Ready to Upload:</strong> {formatFileSize(imageStats.compressedSizeBytes)}
                  {imageStats.width > 0 && imageStats.height > 0
                    ? ` (${imageStats.width}×${imageStats.height}px, ${imageStats.format})`
                    : ''}
                  {imageStats.warning ? ` — ${imageStats.warning}` : ''}
                </span>
              </div>
            )}
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              style={{ display: 'none' }}
              id="box-photo-upload"
            />
            <label htmlFor="box-photo-upload" className="upload-dropzone">
              {previewUrl ? (
                <>
                  <img
                    src={previewUrl}
                    alt="Storage box preview"
                    className="upload-preview-img"
                  />
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary-dark)' }}>
                    {imageFile?.name || 'Box photo selected'} — Click to replace
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud size={36} color="var(--primary)" />
                  <strong style={{ color: 'var(--primary-dark)' }}>
                    Click to upload Storage Box Photo *
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    JPG, PNG, or WEBP (max 10 MB — original preserved)
                  </span>
                </>
              )}
            </label>
          </div>
        </div>
      </section>

      <section className="card admin-section-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="admin-step-title" style={{ marginBottom: 0 }}>
            <span className="admin-step-num">2</span>
            <span>
              Medicine / Table Entries in{' '}
              {boxName.trim() ? `"${boxName.trim().toUpperCase()}"` : 'this Box'} ({entries.length})
            </span>
          </div>
        </div>

        {entries.map((entry, index) => (
          <div
            key={entry.localId}
            ref={index === entries.length - 1 ? lastEntryRef : null}
            className="entry-card"
          >
            <div className="entry-card-header">
              <span className="entry-card-title">
                Table / Medicine #{index + 1}
              </span>
              {entries.length > 1 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => handleRemoveEntry(entry.localId)}
                >
                  <Trash2 size={15} />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="form-grid-3" style={{ marginBottom: 12 }}>
              <div className="field">
                <label>Medicine / Table Name *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., TELMA"
                  value={entry.medicineName}
                  onChange={(e) =>
                    updateEntry(entry.localId, 'medicineName', e.target.value)
                  }
                />
              </div>

              <div className="field">
                <label>Category *</label>
                <select
                  className="select"
                  value={entry.categoryId}
                  onChange={(e) =>
                    updateEntry(entry.localId, 'categoryId', e.target.value)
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
                <BrandAutocomplete
                  placeholder="e.g., Glenmark"
                  value={entry.brandName}
                  onChange={(next) =>
                    updateEntry(entry.localId, 'brandName', next)
                  }
                />
              </div>
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label>Combination / Composition</label>
                <CombinationAutocomplete
                  placeholder="e.g., Telmisartan 40 mg"
                  value={entry.combination}
                  onChange={(next) =>
                    updateEntry(entry.localId, 'combination', next)
                  }
                />
              </div>

              <div className="field">
                <label>Purpose</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., Blood pressure management"
                  value={entry.purpose}
                  onChange={(e) =>
                    updateEntry(entry.localId, 'purpose', e.target.value)
                  }
                />
              </div>

              <div className="field">
                <label>Quantity (optional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g., 15 strips"
                  value={entry.quantity}
                  onChange={(e) =>
                    updateEntry(entry.localId, 'quantity', e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        ))}

        <div className="admin-sticky-bar">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleNextTable}
          >
            <Plus size={18} />
            <span>Next Table</span>
          </button>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ minWidth: 180 }}
            disabled={isSaving || isCompressing}
          >
            <Save size={18} />
            <span>{isSaving ? 'Uploading & Saving...' : 'SAVE BOX'}</span>
          </button>
        </div>
      </section>
    </form>
  );
}
