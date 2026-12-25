import { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, X, Search } from 'lucide-react';
import {
  fetchMedicinesByIds,
  getSelectedQuantities,
  resolveImageUrl,
  saveSelectedQuantities,
} from '../services/inventoryService';
import { getCategoryStyle } from '../utils/categoryColors';
import MedicineDetailsModal from '../components/MedicineDetailsModal';
import BoxImagePreviewModal from '../components/BoxImagePreviewModal';
import './SelectedViewPage.css';

export default function SelectedViewPage({
  selectedIds,
  dataVersion,
  onBack,
  onRemoveOne,
  onClearAll,
  onGoToSearch,
}) {
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [quantities, setQuantities] = useState(() => getSelectedQuantities());
  const [loading, setLoading] = useState(false);

  function handleQtyChange(medicineId, val) {
    setQuantities((prev) => {
      const next = { ...prev, [medicineId]: val };
      saveSelectedQuantities(next);
      return next;
    });
  }

  function handleRemoveWithQty(medicineId) {
    setQuantities((prev) => {
      const next = { ...prev };
      delete next[medicineId];
      saveSelectedQuantities(next);
      return next;
    });
    onRemoveOne(medicineId);
  }

  function handleClearAllWithQty() {
    setQuantities({});
    saveSelectedQuantities({});
    onClearAll();
  }
  const [detailsItem, setDetailsItem] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  useEffect(() => {
    let active = true;
    if (!selectedIds.length) {
      setSelectedMedicines([]);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    fetchMedicinesByIds(selectedIds)
      .then((items) => {
        if (active) setSelectedMedicines(items || []);
      })
      .catch(() => {
        if (active) setSelectedMedicines([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedIds, dataVersion]);

  return (
    <div className="selected-view-page">
      <div className="selected-toolbar">
        <div className="selected-toolbar-left">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onBack}
            aria-label="Back to previous page"
            title="Back to previous page"
          >
            <ArrowLeft size={19} />
            <span>Back</span>
          </button>
          <h1 className="page-title">Selected Products</h1>
          <span className="selected-count-badge">
            {selectedMedicines.length} Selected
          </span>
        </div>

        <div className="selected-toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onGoToSearch}
          >
            <Search size={17} />
            <span>Add More</span>
          </button>

          {selectedMedicines.length > 0 && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleClearAllWithQty}
            >
              <Trash2 size={17} />
              <span>Clear All Selections</span>
            </button>
          )}
        </div>
      </div>

      {!loading && selectedMedicines.length === 0 ? (
        <div className="card selected-empty">
          <h2>No products selected yet</h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 420, fontSize: '1rem' }}>
            Search for medicines and click <strong>Add to Selected List</strong> to view their storage box photos side by side here.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 8 }}
            onClick={onGoToSearch}
          >
            <Search size={18} />
            <span>Search Medicines</span>
          </button>
        </div>
      ) : (
        <div className="selected-grid" aria-label="Selected medicines grid">
          {selectedMedicines.map((item) => {
            const catStyle = getCategoryStyle(item.categoryName);
            return (
              <article
                key={item.medicineId}
                className="selected-card"
                style={{
                  background: catStyle.bg,
                  borderColor: catStyle.border,
                }}
                onClick={() => setDetailsItem(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailsItem(item);
                  }
                }}
                aria-label={`Open full details for ${item.medicineName} in ${item.boxName}`}
              >
                <button
                  type="button"
                  className="selected-remove-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveWithQty(item.medicineId);
                  }}
                  aria-label={`Remove ${item.medicineName}`}
                  title={`Remove ${item.medicineName}`}
                >
                  <X size={16} />
                </button>

                <div className="selected-img-stage">
                  <img
                    src={resolveImageUrl(item.boxImagePath)}
                    alt={`${item.boxName} storage box`}
                    className="selected-box-img"
                  />
                </div>

                <div className="selected-caption" style={{ background: catStyle.bg }}>
                  <div className="selected-med-name">{item.medicineName}</div>
                  <div className="selected-box-name">BOX: {item.boxName}</div>
                  <div
                    className="selected-qty-row"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <label
                      htmlFor={`selected-qty-${item.medicineId}`}
                      className="selected-qty-label"
                    >
                      Qty:
                    </label>
                    <input
                      id={`selected-qty-${item.medicineId}`}
                      type="text"
                      className="selected-qty-input"
                      placeholder="e.g. 2 strips"
                      value={quantities[item.medicineId] || ''}
                      onChange={(e) => handleQtyChange(item.medicineId, e.target.value)}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Consistent Enlarged Details Modal (ALL 7 fields + zoomable box photo) */}
      <MedicineDetailsModal
        medicine={detailsItem}
        showSelectionActions={false}
        onZoomImage={(item) => setPreviewItem(item)}
        onClose={() => setDetailsItem(null)}
      />

      <BoxImagePreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
}
