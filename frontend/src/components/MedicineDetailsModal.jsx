import { X, Package, Check, Plus, Eye } from 'lucide-react';
import './MedicineDetailsModal.css';

export default function MedicineDetailsModal({
  medicine,
  isSelected,
  selectedCount,
  onToggleSelect,
  onOpenViewPage,
  onClose,
}) {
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
        <div className="details-modal-header">
          <span className="details-modal-kicker">Medicine &amp; Storage Box Details</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close details modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="details-modal-body">
          {/* LEFT SIDE: Storage Box Photograph */}
          <div className="details-image-pane">
            <div className="details-image-frame">
              <img
                src={medicine.boxImagePath}
                alt={`${medicine.boxName} storage box`}
                className="details-box-img"
              />
            </div>
            <div className="details-image-caption">
              Storage Box Photo: <strong>{medicine.boxName}</strong>
            </div>
          </div>

          {/* RIGHT SIDE: Medicine Details */}
          <div className="details-info-pane">
            <div>
              <h2 className="details-medicine-name">{medicine.medicineName}</h2>
              <div style={{ marginTop: 10 }}>
                <span className="details-box-highlight">
                  <Package size={18} />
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
                <span className="details-value">
                  {medicine.combination || '—'}
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">Brand Name</span>
                <span className="details-value">
                  {medicine.brandName || '—'}
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">Purpose</span>
                <span className="details-value">
                  {medicine.purpose || '—'}
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">Category</span>
                <span className="details-value">
                  <span className="badge">{medicine.categoryName}</span>
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">Quantity</span>
                <span className="details-value">
                  {medicine.quantity || 'Not specified'}
                </span>
              </div>
            </div>

            <div className="details-actions">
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

              {selectedCount > 0 && (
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
