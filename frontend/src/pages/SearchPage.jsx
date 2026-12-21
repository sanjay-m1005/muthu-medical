import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Package, Plus, Check, Eye, RotateCcw } from 'lucide-react';
import { fetchCategories, searchMedicines } from '../services/inventoryService';
import MedicineDetailsModal from '../components/MedicineDetailsModal';
import './SearchPage.css';

export default function SearchPage({
  initialQuery = '',
  initialCategoryId = '',
  dataVersion,
  selectedIds,
  onToggleSelect,
  onOpenViewPage,
}) {
  const [query, setQuery] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeMedicine, setActiveMedicine] = useState(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      searchMedicines(query, categoryId)
        .then((items) => {
          if (active) setResults(items || []);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, categoryId, dataVersion]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const suggestions = useMemo(
    () => (query.trim() ? results.slice(0, 7) : []),
    [query, results]
  );

  const activeCategoryName = categories.find(
    (c) => String(c.id) === String(categoryId)
  )?.name;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Medicine Search</h1>
          <p className="page-subtitle">
            Search live SQL Server inventory by name, partial name, composition, or brand
          </p>
        </div>

        {selectedIds.length > 0 && (
          <button type="button" className="btn btn-primary" onClick={onOpenViewPage}>
            <Eye size={18} />
            <span>View Selected ({selectedIds.length})</span>
          </button>
        )}
      </div>

      <div className="card search-controls-card">
        <div className="search-bar-row">
          <div className="search-autocomplete-wrap" ref={wrapRef}>
            <Search size={18} className="search-input-icon" aria-hidden="true" />
            <input
              type="text"
              className="input search-main-input"
              placeholder="Search e.g. TELMA, PAN, Telmisartan, Glenmark..."
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              autoFocus
            />
            {query && (
              <button
                type="button"
                className="search-clear-x"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setShowSuggestions(false);
                }}
              >
                <X size={16} />
              </button>
            )}

            {showSuggestions && query.trim() && suggestions.length > 0 && (
              <div className="suggestions-dropdown" role="listbox" aria-label="Search suggestions">
                {suggestions.map((item) => (
                  <button
                    key={item.medicineId}
                    type="button"
                    className="suggestion-item"
                    onClick={() => {
                      setQuery(item.medicineName);
                      setShowSuggestions(false);
                      setActiveMedicine(item);
                    }}
                  >
                    <div>
                      <div className="suggestion-main">{item.medicineName}</div>
                      <div className="suggestion-sub">
                        {item.combination || item.brandName || item.categoryName}
                      </div>
                    </div>
                    <span className="suggestion-box-tag">{item.boxName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            className="select"
            style={{ height: 46 }}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ height: 46 }}
            onClick={() => {
              setQuery('');
              setCategoryId('');
              setShowSuggestions(false);
            }}
          >
            <RotateCcw size={16} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="search-meta-bar">
        <span>
          {loading ? (
            'Searching...'
          ) : (
            <>
              Showing <strong>{results.length}</strong>{' '}
              {results.length === 1 ? 'medicine' : 'medicines'}
              {activeCategoryName ? (
                <>
                  {' '}
                  in <strong>{activeCategoryName}</strong>
                </>
              ) : null}
              {query.trim() ? (
                <>
                  {' '}
                  matching <strong>&ldquo;{query.trim()}&rdquo;</strong>
                </>
              ) : null}
            </>
          )}
        </span>
        {selectedIds.length > 0 && (
          <span className="badge badge-accent">
            {selectedIds.length} selected for View page
          </span>
        )}
      </div>

      {!loading && results.length === 0 ? (
        <div className="card empty-search-state">
          <h3>No matching medicines found</h3>
          <p style={{ marginTop: 6 }}>
            Try a shorter name (like <strong>PAN</strong>), a composition, or clear the category filter.
          </p>
        </div>
      ) : (
        <div className="results-grid">
          {results.map((item) => {
            const isSelected = selectedSet.has(item.medicineId);
            return (
              <article
                key={item.medicineId}
                className={`result-card ${isSelected ? 'selected' : ''}`}
                onClick={() => setActiveMedicine(item)}
              >
                <div className="result-top">
                  <div>
                    <h3 className="result-name">{item.medicineName}</h3>
                    <span className="badge" style={{ marginTop: 6 }}>
                      {item.categoryName}
                    </span>
                  </div>
                  <span className="result-box-pill">
                    <Package size={13} />
                    {item.boxName}
                  </span>
                </div>

                <div className="result-details">
                  <div>
                    <strong>Composition:</strong> {item.combination || '—'}
                  </div>
                  <div>
                    <strong>Brand:</strong> {item.brandName || '—'}
                  </div>
                  {item.quantity && (
                    <div>
                      <strong>Qty:</strong> {item.quantity}
                    </div>
                  )}
                </div>

                <div className="result-footer">
                  <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Click for Box Photo &amp; Details
                  </span>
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
        onClose={() => setActiveMedicine(null)}
      />
    </div>
  );
}
