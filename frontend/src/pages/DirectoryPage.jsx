import { useEffect, useState } from 'react';
import { ArrowLeft, Pill, FlaskConical, Building2 } from 'lucide-react';
import {
  fetchBrandsDirectory,
  fetchCombinationsDirectory,
  fetchProductsDirectory,
} from '../services/inventoryService';
import { getCategoryStyle } from '../utils/categoryColors';

const META = {
  products: {
    title: 'Total Products (A–Z)',
    subtitle: 'All saved products in alphabetical order with category',
    icon: Pill,
    empty: 'No products stored yet.',
  },
  combinations: {
    title: 'All Combinations (A–Z)',
    subtitle: 'Unique combination names — each shown once',
    icon: FlaskConical,
    empty: 'No combinations stored yet.',
  },
  brands: {
    title: 'All Brands (A–Z)',
    subtitle: 'Unique brand names — each shown once',
    icon: Building2,
    empty: 'No brands stored yet.',
  },
};

export default function DirectoryPage({ mode = 'products', dataVersion, onBack }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const info = META[mode] || META.products;
  const Icon = info.icon;

  useEffect(() => {
    let active = true;
    const loader =
      mode === 'combinations'
        ? fetchCombinationsDirectory
        : mode === 'brands'
          ? fetchBrandsDirectory
          : fetchProductsDirectory;

    setLoading(true);
    setError('');
    loader()
      .then((res) => {
        if (active) setItems(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load list.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, dataVersion]);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>
          <div>
            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon size={22} color="var(--primary)" />
              <span>{info.title}</span>
            </h1>
            <p className="page-subtitle">{info.subtitle}</p>
          </div>
        </div>

        <span
          className="badge"
          style={{
            background: 'var(--primary-light)',
            color: 'var(--primary-dark)',
            fontSize: '0.94rem',
            padding: '7px 14px',
          }}
        >
          Total: {items.length}
        </span>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <span>{error}</span>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading A–Z list...
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
            {info.empty}
          </div>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map((item, idx) => {
              if (mode === 'products') {
                const catStyle = getCategoryStyle(item.categoryName);
                return (
                  <li
                    key={item.medicineId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '13px 18px',
                      borderBottom:
                        idx < items.length - 1 ? '1px solid var(--border)' : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span
                        style={{
                          minWidth: 28,
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                        }}
                      >
                        {idx + 1}.
                      </span>
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '1rem',
                          color: 'var(--text)',
                          wordBreak: 'break-word',
                        }}
                      >
                        {item.medicineName}
                      </span>
                    </div>
                    <span
                      className="badge"
                      style={{
                        background: catStyle.badgeBg,
                        color: catStyle.badgeText,
                        border: `1px solid ${catStyle.border}`,
                        flexShrink: 0,
                      }}
                    >
                      {item.categoryName}
                    </span>
                  </li>
                );
              }

              return (
                <li
                  key={item}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '13px 18px',
                    borderBottom:
                      idx < items.length - 1 ? '1px solid var(--border)' : 'none',
                  }}
                >
                  <span
                    style={{
                      minWidth: 28,
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                    }}
                  >
                    {idx + 1}.
                  </span>
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: '1rem',
                      color: 'var(--text)',
                      wordBreak: 'break-word',
                    }}
                  >
                    {item}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
