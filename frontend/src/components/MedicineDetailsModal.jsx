import { useEffect } from 'react';
import { X, Package, Check, Plus, Eye, ZoomIn } from 'lucide-react';
import { resolveImageUrl } from '../services/inventoryService';
import './MedicineDetailsModal.css';

export default function MedicineDetailsModal({
  medicine,
  isSelected = false,
  selectedCount = 0,
  showSelectionActions = true,
  onToggleSelect,
  onOpenViewPage,
  onZoomImage,
  onClose,
}) {
  useEffect(() => {
    if (!medicine) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [medicine, onClose]);

  if (!medicine) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel details-modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`${medicine.medicineName} details`}
      >
        {/* TOP: Tablet / Medicine Name + Store Place + Close Button */}
        <div className="details-modal-header">
          <div className="details-top-identity">
            <h2 className="details-medicine-name">{medicine.medicineName}</h2>
            <span className="details-box-highlight">
              <Package size={17} />
              <span>Stored in: {medicine.boxName}</span>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-icon details-close-btn"
            onClick={onClose}
            aria-label="Close details modal"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="details-modal-body">
          {/* CENTER: Storage Box Image */}
          <div className="details-image-pane">
            <div
              className="details-image-frame"
              onClick={onZoomImage ? () => onZoomImage(medicine) : undefined}
              title={onZoomImage ? 'Click to view full-size image' : undefined}
            >
              <img
                src={resolveImageUrl(medicine.boxImagePath)}
                alt={`${medicine.boxName} storage box`}
                className="details-box-img"
              />
              {onZoomImage && (
                <span className="details-zoom-chip">
                  <ZoomIn size={14} />
                  <span>Enlarge</span>
                </span>
              )}
            </div>
          </div>

          {/* BOTTOM: Only Combination, Purpose, and Brand */}
          <div className="details-info-pane">
            <div className="details-table">
              <div className="details-row">
                <span className="details-label">Combination</span>
                <span className="details-value">{medicine.combination || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Purpose</span>
                <span className="details-value">{medicine.purpose || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Brand</span>
                <span className="details-value">{medicine.brandName || '—'}</span>
              </div>
            </div>

            <div className="details-actions">
              {showSelectionActions && onToggleSelect && (
                <button
                  type="button"
                  className={`btn ${isSelected ? 'btn-accent' : 'btn-primary'}`}
                  style={{ flex: 1, minWidth: 165 }}
                  onClick={() => onToggleSelect(medicine.medicineId)}
                >
                  {isSelected ? <Check size={18} /> : <Plus size={18} />}
                  <span>
                    {isSelected
                      ? 'Added to Selected'
                      : 'Add to Selected List'}
                  </span>
                </button>
              )}

              {showSelectionActions && selectedCount > 0 && onOpenViewPage && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    onClose();
                    onOpenViewPage();
                  }}
                >
                  <Eye size={17} />
                  <span>View ({selectedCount})</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
