import { useEffect, useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  Play,
  Square,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  SkipForward,
  Loader2,
} from 'lucide-react';
import { uploadBulkBoxImage } from '../../services/inventoryService';
import { compressBoxImage, formatFileSize } from '../../utils/imageCompressor';
import './admin.css';

const DEFAULT_BATCH_SIZE = 3; // Uploads 3 images at a time so browser & API never freeze
const PAGE_WINDOW_STEP = 50;  // Keeps DOM fast even with 1,000+ queued images

function deriveBoxNameFromFilename(fileName) {
  const clean = (fileName || '').replace(/\.[^.]+$/, '');
  return clean.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}

export default function BulkUploadPage({ onDataChanged }) {
  const [items, setItems] = useState([]);
  const [duplicatePolicy, setDuplicatePolicy] = useState('skip'); // 'skip' | 'replace'
  const [batchSize, setBatchSize] = useState(DEFAULT_BATCH_SIZE);
  const [isRunning, setIsRunning] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_WINDOW_STEP);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'success' | 'skipped' | 'failed'
  const [banner, setBanner] = useState(null);

  const fileInputRef = useRef(null);
  const stopFlagRef = useRef(false);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const counts = useMemo(() => {
    const c = { total: items.length, pending: 0, active: 0, created: 0, updated: 0, skipped: 0, failed: 0 };
    for (const it of items) {
      if (it.status === 'pending') c.pending++;
      else if (it.status === 'compressing' || it.status === 'uploading') c.active++;
      else if (it.status === 'created') c.created++;
      else if (it.status === 'updated') c.updated++;
      else if (it.status === 'skipped') c.skipped++;
      else if (it.status === 'failed') c.failed++;
    }
    return c;
  }, [items]);

  const completed = counts.created + counts.updated + counts.skipped + counts.failed;
  const progressPct = counts.total > 0 ? Math.round((completed / counts.total) * 100) : 0;

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    if (statusFilter === 'success') return items.filter((i) => i.status === 'created' || i.status === 'updated');
    if (statusFilter === 'pending') return items.filter((i) => i.status === 'pending' || i.status === 'compressing' || i.status === 'uploading');
    return items.filter((i) => i.status === statusFilter);
  }, [items, statusFilter]);

  function updateItem(id, patch) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function handleSelectFiles(e) {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setBanner(null);
    const existingKeys = new Set(
      items.map((it) => `${it.file.name}::${it.file.size}`)
    );

    const added = [];
    let dupSkipped = 0;

    for (const file of selected) {
      if (!file.type.startsWith('image/')) continue;
      const key = `${file.name}::${file.size}`;
      if (existingKeys.has(key)) {
        dupSkipped++;
        continue;
      }
      existingKeys.add(key);
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        boxName: deriveBoxNameFromFilename(file.name),
        status: 'pending', // 'pending' | 'compressing' | 'uploading' | 'created' | 'updated' | 'skipped' | 'failed'
        originalSizeBytes: file.size,
        compressedSizeBytes: null,
        warning: '',
        message: 'Waiting to upload',
        url: '',
      });
    }

    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
    }
    if (dupSkipped > 0) {
      setBanner({
        type: 'info',
        text: `Added ${added.length} image(s). Ignored ${dupSkipped} duplicate file(s) already in the queue.`,
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function processOne(item) {
    if (stopFlagRef.current) return;

    if (!item.boxName.trim()) {
      updateItem(item.id, { status: 'failed', message: 'Storage box name cannot be empty.' });
      return;
    }

    try {
      updateItem(item.id, { status: 'compressing', message: 'Compressing image (10 KB–200 KB target)...', warning: '' });
      const compressed = await compressBoxImage(item.file);
      if (stopFlagRef.current) {
        updateItem(item.id, { status: 'pending', message: 'Paused by admin.' });
        return;
      }

      updateItem(item.id, {
        status: 'uploading',
        compressedSizeBytes: compressed.compressedSizeBytes,
        warning: compressed.warning || '',
        message: `Uploading ${formatFileSize(compressed.compressedSizeBytes)} to Cloudinary...`,
      });

      const res = await uploadBulkBoxImage({
        boxName: item.boxName,
        imageFile: compressed.file,
        originalFileSizeBytes: compressed.originalSizeBytes,
        duplicatePolicy,
      });

      if (res.ok) {
        updateItem(item.id, {
          status: res.status === 'updated' ? 'updated' : 'created',
          message: res.message || 'Uploaded successfully.',
          url: res.box?.boxImagePath || '',
        });
      } else if (res.skipped) {
        updateItem(item.id, {
          status: 'skipped',
          message: res.error || 'Duplicate box skipped (existing medicines kept safe).',
        });
      } else {
        updateItem(item.id, {
          status: 'failed',
          message: res.error || 'Upload failed.',
        });
      }
    } catch (err) {
      updateItem(item.id, {
        status: 'failed',
        message: err.message || 'Unexpected error during compression or upload.',
      });
    }
  }

  async function runQueue(targetIds = null) {
    if (isRunning) return;

    const queue = itemsRef.current.filter((it) => {
      if (targetIds) return targetIds.includes(it.id);
      return it.status === 'pending' || it.status === 'failed';
    });

    if (queue.length === 0) {
      setBanner({ type: 'info', text: 'No pending or failed images to upload.' });
      return;
    }

    stopFlagRef.current = false;
    setIsRunning(true);
    setBanner(null);

    const concurrency = Math.max(1, Math.min(5, Number(batchSize) || DEFAULT_BATCH_SIZE));
    let cursor = 0;

    async function worker() {
      while (!stopFlagRef.current && cursor < queue.length) {
        const current = queue[cursor++];
        if (!current) break;
        await processOne(current);
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));

    setIsRunning(false);
    await onDataChanged();

    if (stopFlagRef.current) {
      setBanner({ type: 'info', text: 'Upload paused safely. Remaining images stay in queue.' });
    } else {
      setBanner({ type: 'success', text: 'Batch finished! Review any skipped or failed items below.' });
    }
  }

  function handleStop() {
    stopFlagRef.current = true;
  }

  function handleClearCompleted() {
    setItems((prev) => prev.filter((it) => it.status === 'pending' || it.status === 'failed'));
  }

  function handleClearAll() {
    if (isRunning) return;
    setItems([]);
    setVisibleCount(PAGE_WINDOW_STEP);
    setBanner(null);
  }

  function renderStatusBadge(status) {
    switch (status) {
      case 'created':
        return <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}><CheckCircle2 size={13} /> Uploaded</span>;
      case 'updated':
        return <span className="badge" style={{ background: '#dbeafe', color: '#1e40af' }}><CheckCircle2 size={13} /> Updated</span>;
      case 'skipped':
        return <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}><SkipForward size={13} /> Skipped</span>;
      case 'failed':
        return <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}><AlertCircle size={13} /> Failed</span>;
      case 'compressing':
      case 'uploading':
        return <span className="badge" style={{ background: '#e0f2fe', color: '#075985' }}><Loader2 size={13} className="spin" /> {status === 'compressing' ? 'Compressing' : 'Uploading'}</span>;
      default:
        return <span className="badge">Pending</span>;
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bulk Image Upload</h1>
          <p className="page-subtitle">
            Upload 1,000+ storage box photos in safe batches with automatic compression (10 KB–200 KB) to Cloudinary
          </p>
        </div>
      </div>

      {banner && (
        <div className={`alert alert-${banner.type === 'error' ? 'error' : banner.type === 'info' ? 'info' : 'success'}`} style={{ marginBottom: 16 }}>
          {banner.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{banner.text}</span>
        </div>
      )}

      <section className="card admin-section-card">
        <div className="box-top-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="bulk-dup-policy">Duplicate Storage Box Name Handling</label>
              <select
                id="bulk-dup-policy"
                className="select"
                value={duplicatePolicy}
                disabled={isRunning}
                onChange={(e) => setDuplicatePolicy(e.target.value)}
              >
                <option value="skip">Skip existing boxes (prevent duplicates — safest)</option>
                <option value="replace">Update box photo only (keep all existing medicines)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="bulk-batch-size">Batch Speed (Simultaneous Uploads)</label>
              <select
                id="bulk-batch-size"
                className="select"
                value={batchSize}
                disabled={isRunning}
                onChange={(e) => setBatchSize(Number(e.target.value))}
              >
                <option value={2}>2 images at a time (safest for slow internet)</option>
                <option value={3}>3 images at a time (recommended)</option>
                <option value={5}>5 images at a time (fast internet)</option>
              </select>
            </div>

            <div className="alert alert-info">
              <span>
                Each filename becomes its Storage Box Name (example: <code>DOLO_BOX.jpg</code> → <strong>DOLO BOX</strong>). Existing medicines are <strong>never</strong> deleted or lost.
              </span>
            </div>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              disabled={isRunning}
              onChange={handleSelectFiles}
              style={{ display: 'none' }}
              id="bulk-photo-picker"
            />
            <label htmlFor="bulk-photo-picker" className="upload-dropzone">
              <UploadCloud size={38} color="var(--primary)" />
              <strong style={{ color: 'var(--primary-dark)' }}>
                Click to select multiple Storage Box Photos
              </strong>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Supports 1,000+ images • JPG, PNG, WEBP, GIF • Auto-compressed before upload
              </span>
            </label>
          </div>
        </div>

        {/* Summary & Controls */}
        {counts.total > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
              <span className="badge">Total: {counts.total}</span>
              <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}>Uploaded: {counts.created}</span>
              <span className="badge" style={{ background: '#dbeafe', color: '#1e40af' }}>Updated: {counts.updated}</span>
              <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>Skipped: {counts.skipped}</span>
              <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>Failed: {counts.failed}</span>
              <span className="badge">Pending: {counts.pending}</span>
            </div>

            <div style={{ width: '100%', height: 10, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden', marginBottom: 14 }}>
              <div
                style={{
                  width: `${progressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--primary), #059669)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {!isRunning ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={counts.pending === 0 && counts.failed === 0}
                    onClick={() => runQueue(null)}
                  >
                    <Play size={16} />
                    <span>Start Upload ({counts.pending + counts.failed})</span>
                  </button>
                ) : (
                  <button type="button" className="btn btn-danger" onClick={handleStop}>
                    <Square size={16} />
                    <span>Pause ({progressPct}%)</span>
                  </button>
                )}

                {!isRunning && counts.failed > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      runQueue(items.filter((i) => i.status === 'failed').map((i) => i.id))
                    }
                  >
                    <RotateCcw size={16} />
                    <span>Retry Failed ({counts.failed})</span>
                  </button>
                )}

                {!isRunning && (counts.created > 0 || counts.updated > 0 || counts.skipped > 0) && (
                  <button type="button" className="btn btn-secondary" onClick={handleClearCompleted}>
                    Clear Completed
                  </button>
                )}

                {!isRunning && (
                  <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={handleClearAll}>
                    <Trash2 size={16} />
                    <span>Clear All</span>
                  </button>
                )}
              </div>

              <select
                className="select"
                style={{ width: 170, height: 38 }}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setVisibleCount(PAGE_WINDOW_STEP);
                }}
              >
                <option value="all">Show All ({counts.total})</option>
                <option value="pending">Pending ({counts.pending + counts.active})</option>
                <option value="success">Success ({counts.created + counts.updated})</option>
                <option value="skipped">Skipped ({counts.skipped})</option>
                <option value="failed">Failed ({counts.failed})</option>
              </select>
            </div>
          </div>
        )}
      </section>

      {filteredItems.length > 0 && (
        <section className="card admin-section-card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ minWidth: 190 }}>Storage Box Name</th>
                  <th>File</th>
                  <th>Size (Original → Compressed)</th>
                  <th>Status</th>
                  <th style={{ minWidth: 200 }}>Details</th>
                  <th style={{ width: 95 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.slice(0, visibleCount).map((it) => (
                  <tr key={it.id}>
                    <td>
                      <input
                        type="text"
                        className="input"
                        style={{ height: 36, fontSize: '0.84rem' }}
                        value={it.boxName}
                        disabled={isRunning || it.status === 'created' || it.status === 'updated'}
                        onChange={(e) => updateItem(it.id, { boxName: e.target.value.toUpperCase() })}
                      />
                    </td>
                    <td style={{ fontSize: '0.82rem', maxWidth: 180, wordBreak: 'break-all' }}>
                      {it.file.name}
                    </td>
                    <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                      {formatFileSize(it.originalSizeBytes)}
                      {it.compressedSizeBytes != null ? ` → ${formatFileSize(it.compressedSizeBytes)}` : ''}
                      {it.warning && (
                        <div style={{ color: '#b45309', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <AlertTriangle size={12} /> Above 200 KB (kept sharp)
                        </div>
                      )}
                    </td>
                    <td>{renderStatusBadge(it.status)}</td>
                    <td style={{ fontSize: '0.8rem', color: it.status === 'failed' ? 'var(--danger)' : 'var(--text-secondary)' }}>
                      {it.message}
                    </td>
                    <td>
                      {it.status === 'failed' && !isRunning ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => runQueue([it.id])}
                        >
                          Retry
                        </button>
                      ) : it.status === 'pending' && !isRunning ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                        >
                          Remove
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredItems.length > visibleCount && (
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVisibleCount((prev) => prev + PAGE_WINDOW_STEP)}
              >
                Show more ({filteredItems.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
