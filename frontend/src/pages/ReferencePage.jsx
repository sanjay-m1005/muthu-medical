import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Package, Plus, Check, Eye } from 'lucide-react';
import { fetchMedicineReferences, resolveImageUrl } from '../services/inventoryService';
import { getCategoryStyle } from '../utils/categoryColors';
import MedicineDetailsModal from '../components/MedicineDetailsModal';
import BoxImagePreviewModal from '../components/BoxImagePreviewModal';
import './ReferencePage.css';

export default function ReferencePage({
  sourceMedicine,
  selectedIds,
  onToggleSelect,
  onOpenViewPage,
  onBack,
  dataVersion,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeMedicine, setActiveMedicine] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  useEffect(() => {
    if (!sourceMedicine?.medicineId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    fetchMedicineReferences(sourceMedicine.medicineId, 100)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load reference alternatives.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sourceMedicine?.medicineId, dataVersion]);

  const comboDisplay = (data?.combination || sourceMedicine?.combination || '').toUpperCase();
  const matches = data?.matches || [];

  return (
    <div className="reference-page">
      <div className="reference-toolbar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>

        {selectedIds.length > 0 && (
          <button type="button" className="btn btn-primary" onClick={onOpenViewPage}>
            <Eye size={17} />
            <span>View Selected ({selectedIds.length})</span>
          </button>
        )}
      </div>

      {/* Top Combination Header */}
      <section className="card reference-header-card">
        <div className="reference-kicker">
          <ArrowRightLeft size={16} />
          <span>Same Combination References</span>
        </div>
        <h1 className="reference-combo-title">
          {comboDisplay || 'No Combination Specified'}
        </h1>
        <p className="reference-sub">
          Reference alternatives for{' '}
          <strong>{sourceMedicine?.medicineName || data?.sourceMedicine?.medicineName}</strong>
          {sourceMedicine?.boxName ? ` (BOX: ${sourceMedicine.boxName})` : ''}
          {!loading && comboDisplay
            ? ` • ${matches.length} matching ${matches.length === 1 ? 'medicine' : 'medicines'} found`
            : ''}
        </p>
      </section>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card reference-empty">Loading matching medicines...</div>
      ) : !comboDisplay ? (
        <div className="card reference-empty">
          <h3>No combination saved for this medicine</h3>
          <p>
            Add a Combination name for <strong>{sourceMedicine?.medicineName}</strong> in Admin Menu → Edit Storage Box to see alternative tablets here.
          </p>
        </div>
      ) : matches.length === 0 ? (
        <div className="card reference-empty">
          <h3>No other medicines match &ldquo;{comboDisplay}&rdquo; yet</h3>
          <p>
            As soon as you add another tablet with the same combination (or ingredient), it will automatically appear here with its box photo!
          </p>
        </div>
      ) : (
        <div className="reference-grid">
          {matches.map(({ medicine: item, matchType }) => {
            const catStyle = getCategoryStyle(item.categoryName);
            const isSelected = selectedSet.has(item.medicineId);
            const isExact = matchType === 'exact';
            return (
              <article
                key={item.medicineId}
                className={`reference-card ${isSelected ? 'selected' : ''}`}
                style={{
                  background: catStyle.bg,
                  borderColor: catStyle.border,
                }}
                onClick={() => setActiveMedicine(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveMedicine(item);
                  }
                }}
              >
                <div className="reference-card-top">
                  <span
                    className={`reference-match-badge ${isExact ? 'exact' : 'ingredient'}`}
                  >
                    {isExact ? 'Exact Combination' : 'Same Ingredient'}
                  </span>
                  <span className="result-box-pill">
                    <Package size={13} />
                    {item.boxName}
                  </span>
                </div>

                <div className="reference-img-stage">
                  <img
                    src={resolveImageUrl(item.boxImagePath)}
                    alt={`${item.boxName} storage box`}
                    className="reference-box-img"
                    loading="lazy"
                  />
                </div>

                <div className="reference-card-info">
                  <div className="reference-med-name">{item.medicineName}</div>
                  <div className="reference-meta">
                    <div>
                      <strong>Combination:</strong> {item.combination || '—'}
                    </div>
                    <div>
                      <strong>Purpose:</strong> {item.purpose || '—'}
                    </div>
                    <div>
                      <strong>Brand:</strong> {item.brandName || '—'}
                    </div>
                  </div>
                </div>

                <div className="reference-card-footer">
                  <span className="reference-tap-hint">Tap for details</span>
                  <button
                    type="button"
                    className={`btn btn-sm ${isSelected ? 'btn-accent' : 'btn-secondary'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect(item.medicineId);
                    }}
                  >
                    {isSelected ? <Check size={14} /> : <Plus size={14} />}
                    <span>{isSelected ? 'Selected' : 'Select'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MedicineDetailsModal
        medicine={activeMedicine}
        isSelected={activeMedicine ? selectedSet.has(activeMedicine.medicineId) : false}
        selectedCount={selectedIds.length}
        onToggleSelect={onToggleSelect}
        onOpenViewPage={onOpenViewPage}
        onZoomImage={(item) => setPreviewItem(item)}
        onClose={() => setActiveMedicine(null)}
      />

      <BoxImagePreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
}
