import { useEffect } from 'react';
import { X } from 'lucide-react';
import { resolveImageUrl } from '../services/inventoryService';

export default function BoxImagePreviewModal({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 1150 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Full-size storage box preview for ${item.boxName}`}
    >
      <div
        className="modal-panel"
        style={{
          maxWidth: 'min(94vw, 1080px)',
          width: 'auto',
          minWidth: 'min(90vw, 520px)',
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            padding: '14px 20px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-muted)',
          }}
        >
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 800 }}>
              {item.medicineName}
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary-dark)' }}>
              BOX: {item.boxName}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            aria-label="Close image preview"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>
        <div
          style={{
            padding: 20,
            background: '#eef3f3',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            maxHeight: 'calc(88vh - 80px)',
          }}
        >
          <img
            src={resolveImageUrl(item.boxImagePath)}
            alt={`${item.boxName} full preview`}
            style={{
              maxWidth: '100%',
              maxHeight: 'calc(82vh - 96px)',
              width: 'auto',
              height: 'auto',
              objectFit: 'contain',
              borderRadius: 'var(--radius-md)',
              background: '#ffffff',
              boxShadow: 'var(--shadow-md)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
