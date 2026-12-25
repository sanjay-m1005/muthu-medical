import { useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { fetchCombinationSuggestions } from '../services/inventoryService';

/**
 * Reusable strict-prefix Combination autocomplete input for Admin forms
 * (Add Storage Box, Edit Storage Box, Manage Medicines).
 * - Typing "P" shows ONLY saved combinations starting with "P".
 * - Supports ArrowDown / ArrowUp / Enter / Escape keyboard navigation.
 */
export default function CombinationAutocomplete({
  value = '',
  onChange,
  placeholder = 'e.g., Paracetamol 650 mg',
  className = 'input',
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const wrapRef = useRef(null);
  const itemRefs = useRef([]);

  useEffect(() => {
    let active = true;
    const trimmed = (value || '').trim().toUpperCase();
    if (!trimmed || !open) {
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(() => {
      setLoading(true);
      fetchCombinationSuggestions(trimmed, 20)
        .then((list) => {
          if (!active) return;
          // Extra safety: enforce strict prefix filter on client as well
          const filtered = (list || [])
            .map((v) => String(v || '').trim().toUpperCase())
            .filter((v) => v.startsWith(trimmed));
          setSuggestions(filtered);
          setActiveIdx(-1);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 80);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value, open]);

  useEffect(() => {
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (activeIdx >= 0) {
      itemRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  function selectSuggestion(val) {
    onChange(val.toUpperCase());
    setOpen(false);
    setActiveIdx(-1);
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
      return;
    }

    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIdx];
      if (chosen) selectSuggestion(chosen);
    }
  }

  const trimmed = (value || '').trim();

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <input
        type="text"
        className={className}
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && Boolean(trimmed)}
        aria-autocomplete="list"
        onFocus={() => {
          if (trimmed) setOpen(true);
        }}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          onChange(next);
          if (next.trim()) {
            setOpen(true);
          } else {
            setOpen(false);
            setSuggestions([]);
            setActiveIdx(-1);
          }
        }}
        onKeyDown={handleKeyDown}
      />

      {open && trimmed && (loading || suggestions.length > 0) && (
        <div
          role="listbox"
          aria-label="Saved combination recommendations"
          style={{
            position: 'absolute',
            top: 'calc(100% + 5px)',
            left: 0,
            right: 0,
            background: 'var(--surface)',
            border: '2px solid var(--primary)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            maxHeight: 230,
            overflowY: 'auto',
            zIndex: 80,
          }}
        >
          {loading && suggestions.length === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Checking saved combinations...
            </div>
          ) : (
            <>
              {suggestions.map((combo, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={combo}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectSuggestion(combo);
                    }}
                    style={{
                      width: '100%',
                      border: 'none',
                      borderBottom: '1px solid var(--border)',
                      background: isActive ? 'var(--primary-light)' : '#ffffff',
                      color: isActive ? 'var(--primary-dark)' : 'var(--text)',
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      textAlign: 'left',
                      fontWeight: isActive ? 800 : 600,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                    }}
                  >
                    <FlaskConical size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
                    <span>{combo}</span>
                  </button>
                );
              })}
              <div
                style={{
                  padding: '6px 12px',
                  fontSize: '0.73rem',
                  color: 'var(--text-muted)',
                  background: 'var(--surface-muted)',
                }}
              >
                Use ↑ ↓ arrows • Enter to select • Esc to close
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
