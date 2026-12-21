import { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, X, Search } from 'lucide-react';
import { fetchMedicinesByIds } from '../services/inventoryService';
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
  const [loading, setLoading] = useState(false);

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
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={18} />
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
              onClick={onClearAll}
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
          <p style={{ color: 'var(--text-secondary)', maxWidth: 420 }}>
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
          {selectedMedicines.map((item) => (
            <article key={item.medicineId} className="selected-card">
              <button
                type="button"
                className="selected-remove-btn"
                onClick={() => onRemoveOne(item.medicineId)}
                aria-label={`Remove ${item.medicineName}`}
                title={`Remove ${item.medicineName}`}
              >
                <X size={16} />
              </button>

              <div className="selected-img-stage">
                <img
                  src={item.boxImagePath}
                  alt={item.medicineName}
                  className="selected-box-img"
                />
              </div>

              <div className="selected-med-name">{item.medicineName}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
