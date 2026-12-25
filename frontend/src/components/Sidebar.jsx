import { useState } from 'react';
import {
  Home,
  Search,
  FlaskConical,
  HeartPulse,
  Shield,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  PackagePlus,
  PackageCheck,
  Trash2,
  TableProperties,
  Tags,
  Palette,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import muruganImg from '../assets/murugan.jpg';
import { resolveImageUrl, unlockAdminWithPassword } from '../services/inventoryService';
import './Sidebar.css';

const ADMIN_ITEMS = [
  { key: 'admin-dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { key: 'admin-add-box', label: 'Add Storage Box', icon: PackagePlus },
  { key: 'admin-edit-box', label: 'Edit Storage Box', icon: PackageCheck },
  { key: 'admin-delete-box', label: 'Delete Storage Box', icon: Trash2 },
  { key: 'admin-manage-medicines', label: 'Manage Medicines', icon: TableProperties },
  { key: 'admin-categories', label: 'Manage Categories', icon: Tags },
  { key: 'admin-personal-edit', label: 'Personal Edit', icon: Palette },
  { key: 'admin-change-password', label: 'Change Admin Password', icon: KeyRound },
];

export default function Sidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
  isAdminUnlocked,
  onUnlockAdmin,
  onLockAdmin,
  onOpenAdminPasswordChange,
  siteSettings,
}) {
  const shopName = siteSettings?.shopName || 'MUTHU MEDICAL';
  const logoSrc = siteSettings?.logoImagePath
    ? resolveImageUrl(siteSettings.logoImagePath)
    : muruganImg;
  const [showAdminPrompt, setShowAdminPrompt] = useState(false);
  const [adminExpanded, setAdminExpanded] = useState(false);
  const [adminPwd, setAdminPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  function handleAdminMenuClick() {
    if (isAdminUnlocked) {
      setAdminExpanded((prev) => !prev);
      return;
    }
    setShowAdminPrompt((prev) => !prev);
    setError('');
    setAdminPwd('');
  }

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    setError('');
    if (!adminPwd.trim()) {
      setError('Enter admin password.');
      return;
    }
    setChecking(true);
    try {
      const res = await unlockAdminWithPassword(adminPwd);
      if (res.ok) {
        onUnlockAdmin();
        setShowAdminPrompt(false);
        setAdminExpanded(true);
        setAdminPwd('');
      } else {
        setError(res.error || 'Incorrect admin password.');
      }
    } finally {
      setChecking(false);
    }
  }

  function handleNav(page) {
    onNavigate(page);
    onClose();
  }

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-header">
        <div className="sidebar-logo-ring">
          <img src={logoSrc} alt={shopName} className="sidebar-logo" />
        </div>
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-name">{shopName}</div>
          <div className="sidebar-brand-sub">Inventory &amp; Finder</div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon sidebar-close-btn"
          onClick={onClose}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Navigation</div>

        <button
          type="button"
          className={`nav-item ${activePage === 'dashboard' ? 'active' : ''}`}
          onClick={() => handleNav('dashboard')}
        >
          <Home size={19} />
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activePage === 'search' ? 'active' : ''}`}
          onClick={() => handleNav('search')}
        >
          <Search size={19} />
          <span>Medicine Search</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activePage === 'search-combination' ? 'active' : ''}`}
          onClick={() => handleNav('search-combination')}
        >
          <FlaskConical size={19} />
          <span>Combination</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activePage === 'search-purpose' ? 'active' : ''}`}
          onClick={() => handleNav('search-purpose')}
        >
          <HeartPulse size={19} />
          <span>Purpose</span>
        </button>

        <div className="nav-section-label" style={{ marginTop: 12 }}>
          Administration
        </div>

        <button
          type="button"
          className={`nav-item nav-item-admin-toggle ${isAdminUnlocked ? 'unlocked' : ''}`}
          onClick={handleAdminMenuClick}
          aria-expanded={isAdminUnlocked ? adminExpanded : showAdminPrompt}
        >
          {isAdminUnlocked ? <ShieldCheck size={19} /> : <Shield size={19} />}
          <span>ADMIN MENU</span>
          <span className="nav-chevron">
            {(isAdminUnlocked ? adminExpanded : showAdminPrompt) ? (
              <ChevronDown size={17} />
            ) : (
              <ChevronRight size={17} />
            )}
          </span>
        </button>

        {/* Inline Admin Password Prompt (no redirect to login page!) */}
        {!isAdminUnlocked && showAdminPrompt && (
          <form onSubmit={handleUnlockSubmit} className="admin-unlock-box">
            <div className="admin-unlock-title">
              <Lock size={14} />
              <span>Admin Password Required</span>
            </div>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showPwd ? 'text' : 'password'}
                data-no-uppercase="true"
                className="input"
                style={{ padding: '8px 34px 8px 10px', fontSize: '0.88rem' }}
                placeholder="Enter admin password"
                value={adminPwd}
                onChange={(e) => {
                  setAdminPwd(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPwd((p) => !p)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 6,
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  padding: 4,
                }}
              >
                {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {error && <div className="admin-unlock-error">{error}</div>}
            <div className="admin-unlock-actions">
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                disabled={checking}
              >
                {checking ? 'Checking...' : 'Unlock'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setShowAdminPrompt(false);
                  setError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Expanded Admin Submenu */}
        {isAdminUnlocked && adminExpanded && (
          <div className="admin-submenu">
            {ADMIN_ITEMS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                className={`admin-subitem ${activePage === key ? 'active' : ''}`}
                onClick={() => {
                  if (key === 'admin-change-password') {
                    onOpenAdminPasswordChange();
                    onClose();
                  } else {
                    handleNav(key);
                  }
                }}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}

            <button
              type="button"
              className="admin-subitem admin-subitem-lock"
              onClick={() => {
                onLockAdmin();
                setAdminExpanded(false);
                onClose();
              }}
            >
              <Lock size={16} />
              <span>Lock Admin Menu</span>
            </button>
          </div>
        )}
      </nav>

      <div className="sidebar-footer">
        1 Storage Box = 1 Photo + Multiple Medicines
      </div>
    </aside>
  );
}
