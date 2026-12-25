import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FlaskConical,
  HeartPulse,
  X,
  Package,
  Plus,
  Check,
  Eye,
  RotateCcw,
  ArrowRightLeft,
} from 'lucide-react';
import {
  fetchCategories,
  fetchCombinationSuggestions,
  fetchMedicineSuggestions,
  fetchPurposeSuggestions,
  searchMedicines,
} from '../services/inventoryService';
import { getCategoryColumnRank, getCategoryStyle } from '../utils/categoryColors';
import MedicineDetailsModal from '../components/MedicineDetailsModal';
import BoxImagePreviewModal from '../components/BoxImagePreviewModal';
import './SearchPage.css';

/**
 * Groups live medicine suggestions by uppercase MedicineName (preserving backend relevance order).
 * Inside any group with multiple categories (e.g., P250), SYRUP is always LEFT (0), TABLET is RIGHT (1).
 */
function groupSuggestionsByName(items) {
  const groups = [];
  const indexByName = new Map();

  for (const item of items) {
    const key = (item.medicineName || '').trim().toUpperCase();
    if (!indexByName.has(key)) {
      indexByName.set(key, groups.length);
      groups.push({ name: key, items: [item] });
    } else {
      groups[indexByName.get(key)].items.push(item);
    }
  }

  for (const g of groups) {
    if (g.items.length > 1) {
      g.items.sort((a, b) => {
        const ra = getCategoryColumnRank(a.categoryName);
        const rb = getCategoryColumnRank(b.categoryName);
        if (ra !== rb) return ra - rb;
        return (a.categoryName || '').localeCompare(b.categoryName || '');
      });
    }
  }

  return groups;
}

export default function SearchPage({
  searchMode = 'name', // 'name' | 'combination' | 'purpose'
  initialQuery = '',
  initialCategoryId = '',
  dataVersion,
  selectedIds,
  onToggleSelect,
  onOpenViewPage,
  onOpenReference,
}) {
  // Single clean search bar tailored to the selected sidebar section
  const [nameQuery, setNameQuery] = useState(() =>
    searchMode === 'name' ? (initialQuery || '').toUpperCase() : ''
  );
  const [combinationQuery, setCombinationQuery] = useState('');
  const [purposeQuery, setPurposeQuery] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // Live suggestions for all 3 search modes
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [showNameDropdown, setShowNameDropdown] = useState(
    searchMode === 'name' && Boolean(initialQuery)
  );
  const [loadingNameSug, setLoadingNameSug] = useState(false);
  // 2D cursor for Medicine Name dropdown (row = group index, col = category side)
  const [nameCursor, setNameCursor] = useState({ row: -1, col: 0 });

  const [comboSuggestions, setComboSuggestions] = useState([]);
  const [showComboDropdown, setShowComboDropdown] = useState(false);
  const [loadingComboSug, setLoadingComboSug] = useState(false);
  const [comboIdx, setComboIdx] = useState(-1);

  const [purposeSuggestions, setPurposeSuggestions] = useState([]);
  const [showPurposeDropdown, setShowPurposeDropdown] = useState(false);
  const [loadingPurposeSug, setLoadingPurposeSug] = useState(false);
  const [purposeIdx, setPurposeIdx] = useState(-1);

  const [activeMedicine, setActiveMedicine] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  const nameWrapRef = useRef(null);
  const comboWrapRef = useRef(null);
  const purposeWrapRef = useRef(null);
  const nameInputRef = useRef(null);
  const comboInputRef = useRef(null);
  const purposeInputRef = useRef(null);
  const nameItemRefs = useRef({});
  const comboItemRefs = useRef([]);
  const purposeItemRefs = useRef([]);

  const groupedNameSuggestions = useMemo(
    () => groupSuggestionsByName(nameSuggestions),
    [nameSuggestions]
  );

  const activeMode = nameQuery.trim()
    ? 'name'
    : combinationQuery.trim()
      ? 'combination'
      : purposeQuery.trim()
        ? 'purpose'
        : 'all';

  // Auto-focus the visible search textbox when opening the page
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (searchMode === 'combination') comboInputRef.current?.focus();
      else if (searchMode === 'purpose') purposeInputRef.current?.focus();
      else nameInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [searchMode]);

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

  // 1. Live Medicine Name recommendations
  useEffect(() => {
    let active = true;
    const trimmed = nameQuery.trim();
    if (!trimmed) {
      setNameSuggestions([]);
      setNameCursor({ row: -1, col: 0 });
      setLoadingNameSug(false);
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(() => {
      setLoadingNameSug(true);
      fetchMedicineSuggestions(trimmed, categoryId, 24)
        .then((items) => {
          if (!active) return;
          setNameSuggestions(items || []);
          setNameCursor({ row: -1, col: 0 });
        })
        .catch(() => {
          if (active) setNameSuggestions([]);
        })
        .finally(() => {
          if (active) setLoadingNameSug(false);
        });
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [nameQuery, categoryId, dataVersion]);

  // 2. Live Combination recommendations (ONLY distinct stored combination names)
  useEffect(() => {
    let active = true;
    const trimmed = combinationQuery.trim();
    if (!trimmed) {
      setComboSuggestions([]);
      setComboIdx(-1);
      setLoadingComboSug(false);
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(() => {
      setLoadingComboSug(true);
      fetchCombinationSuggestions(trimmed, 20)
        .then((items) => {
          if (!active) return;
          setComboSuggestions(items || []);
          setComboIdx(-1);
        })
        .catch(() => {
          if (active) setComboSuggestions([]);
        })
        .finally(() => {
          if (active) setLoadingComboSug(false);
        });
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [combinationQuery, dataVersion]);

  // 3. Live Purpose recommendations (ONLY distinct stored purpose names)
  useEffect(() => {
    let active = true;
    const trimmed = purposeQuery.trim();
    if (!trimmed) {
      setPurposeSuggestions([]);
      setPurposeIdx(-1);
      setLoadingPurposeSug(false);
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(() => {
      setLoadingPurposeSug(true);
      fetchPurposeSuggestions(trimmed, 20)
        .then((items) => {
          if (!active) return;
          setPurposeSuggestions(items || []);
          setPurposeIdx(-1);
        })
        .catch(() => {
          if (active) setPurposeSuggestions([]);
        })
        .finally(() => {
          if (active) setLoadingPurposeSug(false);
        });
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [purposeQuery, dataVersion]);

  // Full search results grid
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      searchMedicines('', categoryId, 150, {
        name: nameQuery,
        combination: combinationQuery,
        purpose: purposeQuery,
      })
        .then((items) => {
          if (active) setResults(items || []);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [nameQuery, combinationQuery, purposeQuery, categoryId, dataVersion]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleOutside(e) {
      if (nameWrapRef.current && !nameWrapRef.current.contains(e.target)) {
        setShowNameDropdown(false);
        setNameCursor({ row: -1, col: 0 });
      }
      if (comboWrapRef.current && !comboWrapRef.current.contains(e.target)) {
        setShowComboDropdown(false);
        setComboIdx(-1);
      }
      if (purposeWrapRef.current && !purposeWrapRef.current.contains(e.target)) {
        setShowPurposeDropdown(false);
        setPurposeIdx(-1);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Auto-scroll highlighted items into view
  useEffect(() => {
    if (nameCursor.row >= 0) {
      const el = nameItemRefs.current[`${nameCursor.row}-${nameCursor.col}`];
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [nameCursor]);

  useEffect(() => {
    if (comboIdx >= 0) comboItemRefs.current[comboIdx]?.scrollIntoView({ block: 'nearest' });
  }, [comboIdx]);

  useEffect(() => {
    if (purposeIdx >= 0) purposeItemRefs.current[purposeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [purposeIdx]);

  /* ------- Handlers: Medicine Name (2D UP/DOWN/LEFT/RIGHT/ENTER/ESC) ------- */
  function openSuggestedMedicine(item) {
    setShowNameDropdown(false);
    setNameCursor({ row: -1, col: 0 });
    setActiveMedicine(item);
  }

  function handleNameKeyDown(e) {
    if (e.key === 'Escape') {
      setShowNameDropdown(false);
      setNameCursor({ row: -1, col: 0 });
      return;
    }

    const isOpen = showNameDropdown && groupedNameSuggestions.length > 0;
    if (!isOpen) {
      if (e.key === 'ArrowDown' && groupedNameSuggestions.length > 0) {
        e.preventDefault();
        setShowNameDropdown(true);
        setNameCursor({ row: 0, col: 0 });
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setNameCursor((prev) => {
        const nextRow = prev.row < 0 ? 0 : (prev.row + 1) % groupedNameSuggestions.length;
        const maxCol = groupedNameSuggestions[nextRow].items.length - 1;
        return { row: nextRow, col: Math.min(prev.col, maxCol) };
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setNameCursor((prev) => {
        const nextRow =
          prev.row <= 0 ? groupedNameSuggestions.length - 1 : prev.row - 1;
        const maxCol = groupedNameSuggestions[nextRow].items.length - 1;
        return { row: nextRow, col: Math.min(prev.col, maxCol) };
      });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setNameCursor((prev) => {
        const row = prev.row < 0 ? 0 : prev.row;
        const len = groupedNameSuggestions[row].items.length;
        const nextCol = prev.row < 0 ? Math.min(1, len - 1) : (prev.col + 1) % len;
        return { row, col: nextCol };
      });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setNameCursor((prev) => {
        const row = prev.row < 0 ? 0 : prev.row;
        const len = groupedNameSuggestions[row].items.length;
        const nextCol = prev.row < 0 ? 0 : prev.col <= 0 ? len - 1 : prev.col - 1;
        return { row, col: nextCol };
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const row = nameCursor.row >= 0 ? nameCursor.row : 0;
      const col = nameCursor.row >= 0 ? nameCursor.col : 0;
      const target = groupedNameSuggestions[row]?.items[col];
      if (target) openSuggestedMedicine(target);
    }
  }

  /* ------- Handlers: Combination Keyboard Nav ------- */
  function selectCombinationSuggestion(val) {
    setCombinationQuery(val.toUpperCase());
    setNameQuery('');
    setPurposeQuery('');
    setShowComboDropdown(false);
    setComboIdx(-1);
  }

  function handleComboKeyDown(e) {
    if (e.key === 'Escape') {
      setShowComboDropdown(false);
      setComboIdx(-1);
      return;
    }
    if (!showComboDropdown || comboSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setComboIdx((p) => (p + 1) % comboSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setComboIdx((p) => (p <= 0 ? comboSuggestions.length - 1 : p - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = comboIdx >= 0 ? comboSuggestions[comboIdx] : comboSuggestions[0];
      if (chosen) selectCombinationSuggestion(chosen);
    }
  }

  /* ------- Handlers: Purpose Keyboard Nav ------- */
  function selectPurposeSuggestion(val) {
    setPurposeQuery(val.toUpperCase());
    setNameQuery('');
    setCombinationQuery('');
    setShowPurposeDropdown(false);
    setPurposeIdx(-1);
  }

  function handlePurposeKeyDown(e) {
    if (e.key === 'Escape') {
      setShowPurposeDropdown(false);
      setPurposeIdx(-1);
      return;
    }
    if (!showPurposeDropdown || purposeSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPurposeIdx((p) => (p + 1) % purposeSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPurposeIdx((p) => (p <= 0 ? purposeSuggestions.length - 1 : p - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = purposeIdx >= 0 ? purposeSuggestions[purposeIdx] : purposeSuggestions[0];
      if (chosen) selectPurposeSuggestion(chosen);
    }
  }

  function handleNameChange(raw) {
    const val = raw.toUpperCase();
    setNameQuery(val);
    if (val) {
      setCombinationQuery('');
      setPurposeQuery('');
      setShowNameDropdown(true);
      setShowComboDropdown(false);
      setShowPurposeDropdown(false);
    } else {
      setShowNameDropdown(false);
      setNameCursor({ row: -1, col: 0 });
    }
  }

  function handleCombinationChange(raw) {
    const val = raw.toUpperCase();
    setCombinationQuery(val);
    if (val) {
      setNameQuery('');
      setPurposeQuery('');
      setShowComboDropdown(true);
      setShowNameDropdown(false);
      setShowPurposeDropdown(false);
    } else {
      setShowComboDropdown(false);
      setComboIdx(-1);
    }
  }

  function handlePurposeChange(raw) {
    const val = raw.toUpperCase();
    setPurposeQuery(val);
    if (val) {
      setNameQuery('');
      setCombinationQuery('');
      setShowPurposeDropdown(true);
      setShowNameDropdown(false);
      setShowComboDropdown(false);
    } else {
      setShowPurposeDropdown(false);
      setPurposeIdx(-1);
    }
  }

  function handleResetAll() {
    setNameQuery('');
    setCombinationQuery('');
    setPurposeQuery('');
    setCategoryId('');
    setNameSuggestions([]);
    setComboSuggestions([]);
    setPurposeSuggestions([]);
    setShowNameDropdown(false);
    setShowComboDropdown(false);
    setShowPurposeDropdown(false);
    setNameCursor({ row: -1, col: 0 });
    setComboIdx(-1);
    setPurposeIdx(-1);
    if (searchMode === 'combination') comboInputRef.current?.focus();
    else if (searchMode === 'purpose') purposeInputRef.current?.focus();
    else nameInputRef.current?.focus();
  }

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const hasAnySplitGroup = groupedNameSuggestions.some((g) => g.items.length > 1);

  const activeCategoryName = categories.find(
    (c) => String(c.id) === String(categoryId)
  )?.name;

  const activeTerm =
    activeMode === 'name'
      ? nameQuery.trim()
      : activeMode === 'combination'
        ? combinationQuery.trim()
        : activeMode === 'purpose'
          ? purposeQuery.trim()
          : '';

  const activeLabel =
    activeMode === 'name'
      ? 'Medicine Name'
      : activeMode === 'combination'
        ? 'Combination'
        : activeMode === 'purpose'
          ? 'Purpose'
          : '';

  const pageTitle =
    searchMode === 'combination'
      ? 'Search by Combination'
      : searchMode === 'purpose'
        ? 'Search by Purpose'
        : 'Medicine Search';

  const pageSubtitle =
    searchMode === 'combination'
      ? 'Type a composition or generic ingredient to find matching medicines and storage boxes'
      : searchMode === 'purpose'
        ? 'Type a symptom or medical use (e.g. FEVER, SUGAR) to locate matching medicines'
        : 'Search by medicine name — same-name categories appear side by side';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{pageTitle}</h1>
          <p className="page-subtitle">{pageSubtitle}</p>
        </div>

        {selectedIds.length > 0 && (
          <button type="button" className="btn btn-primary" onClick={onOpenViewPage}>
            <Eye size={18} />
            <span>View Selected ({selectedIds.length})</span>
          </button>
        )}
      </div>

      {/* Single Clean Search Bar (tailored to Home -> Medicine Search / Combination / Purpose) */}
      <div className="card search-controls-card">
        <div className="search-single-bar-row">
          {/* 1. Medicine Name Search */}
          {searchMode === 'name' && (
          <div className={`search-field-group search-field-grow ${activeMode === 'name' ? 'active' : ''}`}>
            <label htmlFor="search-medicine-name" className="search-field-label">
              <Search size={15} />
              <span>Search by Medicine Name</span>
            </label>
            <div className="search-autocomplete-wrap" ref={nameWrapRef}>
              <Search size={18} className="search-input-icon" aria-hidden="true" />
              <input
                ref={nameInputRef}
                id="search-medicine-name"
                type="text"
                className="input search-main-input"
                placeholder="e.g. P250, DOLO..."
                value={nameQuery}
                autoComplete="off"
                role="combobox"
                aria-expanded={showNameDropdown && Boolean(nameQuery.trim())}
                aria-autocomplete="list"
                aria-controls="medicine-suggestions-list"
                onFocus={() => {
                  if (nameQuery.trim()) setShowNameDropdown(true);
                }}
                onChange={(e) => handleNameChange(e.target.value)}
                onKeyDown={handleNameKeyDown}
              />
              {nameQuery && (
                <button
                  type="button"
                  className="search-clear-x"
                  aria-label="Clear medicine name search"
                  onClick={() => {
                    setNameQuery('');
                    setNameSuggestions([]);
                    setShowNameDropdown(false);
                    setNameCursor({ row: -1, col: 0 });
                    nameInputRef.current?.focus();
                  }}
                >
                  <X size={17} />
                </button>
              )}

              {showNameDropdown && nameQuery.trim() && (
                <div
                  id="medicine-suggestions-list"
                  className={`suggestions-dropdown ${hasAnySplitGroup ? 'suggestions-dropdown-wide' : ''}`}
                  role="listbox"
                  aria-label="Live medicine recommendations"
                >
                  {loadingNameSug && groupedNameSuggestions.length === 0 ? (
                    <div className="suggestion-empty">Searching recommendations...</div>
                  ) : groupedNameSuggestions.length === 0 ? (
                    <div className="suggestion-empty">
                      No stored medicine matches &ldquo;{nameQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <>
                      {groupedNameSuggestions.map((group, rIdx) => {
                        const isSplit = group.items.length > 1;
                        return (
                          <div key={group.name} className="suggestion-group-row">
                            <div className={isSplit ? 'suggestion-split-grid' : 'suggestion-single-wrap'}>
                              {group.items.map((item, cIdx) => {
                                const style = getCategoryStyle(item.categoryName);
                                const isHighlighted =
                                  nameCursor.row === rIdx && nameCursor.col === cIdx;
                                return (
                                  <button
                                    key={item.medicineId}
                                    ref={(el) => {
                                      nameItemRefs.current[`${rIdx}-${cIdx}`] = el;
                                    }}
                                    type="button"
                                    role="option"
                                    aria-selected={isHighlighted}
                                    className={`suggestion-card-btn ${isHighlighted ? 'highlighted' : ''}`}
                                    style={{
                                      background: style.bg,
                                      borderColor: isHighlighted ? undefined : style.border,
                                    }}
                                    onMouseEnter={() => setNameCursor({ row: rIdx, col: cIdx })}
                                    onClick={() => openSuggestedMedicine(item)}
                                  >
                                    <div className="suggestion-card-top">
                                      <span className="suggestion-main">
                                        <span>{item.medicineName}</span>
                                        <span aria-hidden="true">–</span>
                                        <span
                                          className="suggestion-category-label"
                                          style={{
                                            background: style.badgeBg,
                                            color: style.badgeText,
                                          }}
                                        >
                                          {(item.categoryName || 'OTHER').toUpperCase()}
                                        </span>
                                      </span>
                                      <span className="suggestion-box-tag">{item.boxName}</span>
                                    </div>
                                    {(item.combination || item.brandName) && (
                                      <div className="suggestion-sub">
                                        {[item.combination, item.brandName].filter(Boolean).join(' • ')}
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                      <div className="suggestion-hint-footer">
                        Use ↑ ↓ ← → arrow keys • Enter to open details • Esc to close
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          {/* 2. Combination Search */}
          {searchMode === 'combination' && (
          <div className={`search-field-group search-field-grow ${activeMode === 'combination' ? 'active' : ''}`}>
            <label htmlFor="search-by-combination" className="search-field-label">
              <FlaskConical size={15} />
              <span>SEARCH BY COMBINATION</span>
            </label>
            <div className="search-autocomplete-wrap" ref={comboWrapRef}>
              <FlaskConical size={18} className="search-input-icon" aria-hidden="true" />
              <input
                ref={comboInputRef}
                id="search-by-combination"
                type="text"
                className="input search-main-input"
                placeholder="e.g. PARACETAMOL..."
                value={combinationQuery}
                autoComplete="off"
                onFocus={() => {
                  if (combinationQuery.trim()) setShowComboDropdown(true);
                }}
                onChange={(e) => handleCombinationChange(e.target.value)}
                onKeyDown={handleComboKeyDown}
              />
              {combinationQuery && (
                <button
                  type="button"
                  className="search-clear-x"
                  aria-label="Clear combination search"
                  onClick={() => {
                    setCombinationQuery('');
                    setComboSuggestions([]);
                    setShowComboDropdown(false);
                    setComboIdx(-1);
                    comboInputRef.current?.focus();
                  }}
                >
                  <X size={17} />
                </button>
              )}

              {showComboDropdown && combinationQuery.trim() && (
                <div className="suggestions-dropdown" role="listbox" aria-label="Combination recommendations">
                  {loadingComboSug && comboSuggestions.length === 0 ? (
                    <div className="suggestion-empty">Searching combinations...</div>
                  ) : comboSuggestions.length === 0 ? (
                    <div className="suggestion-empty">
                      No stored combination matches &ldquo;{combinationQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <>
                      {comboSuggestions.map((combo, idx) => (
                        <button
                          key={combo}
                          ref={(el) => {
                            comboItemRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={idx === comboIdx}
                          className={`simple-suggestion-item ${idx === comboIdx ? 'highlighted' : ''}`}
                          onMouseEnter={() => setComboIdx(idx)}
                          onClick={() => selectCombinationSuggestion(combo)}
                        >
                          <FlaskConical size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
                          <span>{combo}</span>
                        </button>
                      ))}
                      <div className="suggestion-hint-footer">
                        Use ↑ ↓ arrows • Enter to filter medicines • Esc to close
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          {/* 3. Purpose Search */}
          {searchMode === 'purpose' && (
          <div className={`search-field-group search-field-grow ${activeMode === 'purpose' ? 'active' : ''}`}>
            <label htmlFor="search-by-purpose" className="search-field-label">
              <HeartPulse size={15} />
              <span>SEARCH BY PURPOSE</span>
            </label>
            <div className="search-autocomplete-wrap" ref={purposeWrapRef}>
              <HeartPulse size={18} className="search-input-icon" aria-hidden="true" />
              <input
                ref={purposeInputRef}
                id="search-by-purpose"
                type="text"
                className="input search-main-input"
                placeholder="e.g. FEVER, SUGAR..."
                value={purposeQuery}
                autoComplete="off"
                onFocus={() => {
                  if (purposeQuery.trim()) setShowPurposeDropdown(true);
                }}
                onChange={(e) => handlePurposeChange(e.target.value)}
                onKeyDown={handlePurposeKeyDown}
              />
              {purposeQuery && (
                <button
                  type="button"
                  className="search-clear-x"
                  aria-label="Clear purpose search"
                  onClick={() => {
                    setPurposeQuery('');
                    setPurposeSuggestions([]);
                    setShowPurposeDropdown(false);
                    setPurposeIdx(-1);
                    purposeInputRef.current?.focus();
                  }}
                >
                  <X size={17} />
                </button>
              )}

              {showPurposeDropdown && purposeQuery.trim() && (
                <div className="suggestions-dropdown" role="listbox" aria-label="Purpose recommendations">
                  {loadingPurposeSug && purposeSuggestions.length === 0 ? (
                    <div className="suggestion-empty">Searching purposes...</div>
                  ) : purposeSuggestions.length === 0 ? (
                    <div className="suggestion-empty">
                      No stored purpose matches &ldquo;{purposeQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <>
                      {purposeSuggestions.map((purpose, idx) => (
                        <button
                          key={purpose}
                          ref={(el) => {
                            purposeItemRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={idx === purposeIdx}
                          className={`simple-suggestion-item ${idx === purposeIdx ? 'highlighted' : ''}`}
                          onMouseEnter={() => setPurposeIdx(idx)}
                          onClick={() => selectPurposeSuggestion(purpose)}
                        >
                          <HeartPulse size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
                          <span>{purpose}</span>
                        </button>
                      ))}
                      <div className="suggestion-hint-footer">
                        Use ↑ ↓ arrows • Enter to filter medicines • Esc to close
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          <div className="search-inline-controls">
            <select
              className="select search-category-select"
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
              style={{ height: 48 }}
              onClick={handleResetAll}
            >
              <RotateCcw size={16} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {activeLabel && (
          <div className="search-active-row">
            <span className="search-active-pill">
              Active Filter: {activeLabel} &ldquo;{activeTerm}&rdquo;
            </span>
          </div>
        )}
      </div>

      {/* Results Count */}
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
              {activeTerm ? (
                <>
                  {' '}
                  matching {activeLabel}{' '}
                  <strong>&ldquo;{activeTerm}&rdquo;</strong>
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
            {activeMode === 'combination'
              ? `No stored medicines match combination "${combinationQuery.trim()}".`
              : activeMode === 'purpose'
                ? `No stored medicines match purpose "${purposeQuery.trim()}".`
                : 'Try a shorter medicine name, a combination (like PARACETAMOL), or a purpose (like FEVER).'}
          </p>
        </div>
      ) : (
        <div className="results-grid">
          {results.map((item) => {
            const isSelected = selectedSet.has(item.medicineId);
            const catStyle = getCategoryStyle(item.categoryName);
            return (
              <article
                key={item.medicineId}
                className={`result-card ${isSelected ? 'selected' : ''}`}
                style={{
                  background: catStyle.bg,
                  borderColor: catStyle.border,
                }}
                onClick={() => setActiveMedicine(item)}
              >
                <div className="result-top">
                  <div>
                    <h3 className="result-name">{item.medicineName}</h3>
                    <span
                      className="badge"
                      style={{
                        marginTop: 7,
                        background: catStyle.badgeBg,
                        color: catStyle.badgeText,
                        border: `1px solid ${catStyle.border}`,
                      }}
                    >
                      {item.categoryName}
                    </span>
                  </div>
                  <span className="result-box-pill">
                    <Package size={14} />
                    {item.boxName}
                  </span>
                </div>

                <div className="result-details">
                  <div>
                    <strong>Combination:</strong> {item.combination || '—'}
                  </div>
                  <div>
                    <strong>Purpose:</strong> {item.purpose || '—'}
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
                  <span style={{ fontSize: '0.84rem', color: 'var(--primary-dark)', fontWeight: 700 }}>
                    Click for Box Photo &amp; Details
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {onOpenReference && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title={
                          item.combination
                            ? `Find alternatives matching ${item.combination}`
                            : 'No combination saved for reference'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenReference(item);
                        }}
                      >
                        <ArrowRightLeft size={14} />
                        <span>Refer</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${isSelected ? 'btn-accent' : 'btn-secondary'}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSelect(item.medicineId);
                      }}
                    >
                      {isSelected ? <Check size={15} /> : <Plus size={15} />}
                      <span>{isSelected ? 'Selected' : 'Select'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Enlarged Consistent Details Modal (ALL 7 fields + zoomable box photo) */}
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
