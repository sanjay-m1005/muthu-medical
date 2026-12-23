import { useEffect } from 'react';
import { X, Package, Check, Plus, Eye, ZoomIn } from 'lucide-react';
import { resolveImageUrl } from '../services/inventoryService';
import { getCategoryStyle } from '../utils/categoryColors';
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

  const catStyle = getCategoryStyle(medicine.categoryName);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel details-modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`${medicine.medicineName} details`}
      >
        <div className="details-modal-header">
          <span className="details-modal-kicker">Medicine &amp; Storage Box Details</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            aria-label="Close details modal"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="details-modal-body">
          {/* LEFT SIDE: Enlarged Storage Box Photograph */}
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
            <div className="details-image-caption">
              Storage Box Photo: <strong>{medicine.boxName}</strong>
            </div>
          </div>

          {/* RIGHT SIDE: Complete Medicine Details (consistent on both Search & View pages) */}
          <div className="details-info-pane">
            <div>
              <h2 className="details-medicine-name">{medicine.medicineName}</h2>
              <div style={{ marginTop: 10 }}>
                <span className="details-box-highlight">
                  <Package size={19} />
                  <span>Stored in: {medicine.boxName}</span>
                </span>
              </div>
            </div>

            <div className="details-table">
              <div className="details-row">
                <span className="details-label">Medicine Name</span>
                <span className="details-value">{medicine.medicineName}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Storage Box</span>
                <span className="details-value">{medicine.boxName}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Combination</span>
                <span className="details-value">{medicine.combination || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Brand Name</span>
                <span className="details-value">{medicine.brandName || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Purpose</span>
                <span className="details-value">{medicine.purpose || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">Category</span>
                <span className="details-value">
                  <span
                    className="badge"
                    style={{
                      background: catStyle.badgeBg,
                      color: catStyle.badgeText,
                      border: `1px solid ${catStyle.border}`,
                    }}
                  >
                    {medicine.categoryName}
                  </span>
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">Quantity</span>
                <span className="details-value">{medicine.quantity || 'Not specified'}</span>
              </div>
            </div>

            <div className="details-actions">
              {showSelectionActions && onToggleSelect && (
                <button
                  type="button"
                  className={`btn ${isSelected ? 'btn-accent' : 'btn-primary'}`}
                  style={{ flex: 1, minWidth: 190 }}
                  onClick={() => onToggleSelect(medicine.medicineId)}
                >
                  {isSelected ? <Check size={18} /> : <Plus size={18} />}
                  <span>
                    {isSelected
                      ? 'Added to Selected List'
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
