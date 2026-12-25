import { useCallback, useEffect, useState } from 'react';
import { Menu, Eye, KeyRound, LogOut, AlertCircle, RefreshCw } from 'lucide-react';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SearchPage from './pages/SearchPage';
import SelectedViewPage from './pages/SelectedViewPage';
import ReferencePage from './pages/ReferencePage';
import DirectoryPage from './pages/DirectoryPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AddStorageBoxPage from './pages/admin/AddStorageBoxPage';
import EditStorageBoxPage from './pages/admin/EditStorageBoxPage';
import DeleteStorageBoxPage from './pages/admin/DeleteStorageBoxPage';
import ManageMedicinesPage from './pages/admin/ManageMedicinesPage';
import ManageCategoriesPage from './pages/admin/ManageCategoriesPage';
import PersonalEditPage from './pages/admin/PersonalEditPage';
import Sidebar from './components/Sidebar';
import ChangePasswordModal from './components/ChangePasswordModal';
import MedicalChatbot from './components/MedicalChatbot';
import muruganImg from './assets/murugan.jpg';
import {
  isLoggedIn,
  isAdminAuthenticated,
  logoutAll,
  lockAdminSession,
  fetchDashboardStats,
  fetchMedicinesByIds,
  getSelectedIds,
  saveSelectedIds,
  getCachedSiteSettings,
  fetchSiteSettings,
  resolveImageUrl,
} from './services/inventoryService';
import './styles/layout.css';

const PAGE_LABELS = {
  dashboard: 'Dashboard',
  search: 'Medicine Search',
  'search-combination': 'Search by Combination',
  'search-purpose': 'Search by Purpose',
  reference: 'Reference Alternatives',
  'directory-products': 'Total Products (A–Z)',
  'directory-combinations': 'All Combinations (A–Z)',
  'directory-brands': 'All Brands (A–Z)',
  selected: 'Selected Products',
  'admin-dashboard': 'Admin Dashboard',
  'admin-add-box': 'Add Storage Box',
  'admin-edit-box': 'Edit Storage Box',
  'admin-delete-box': 'Delete Storage Box',
  'admin-manage-medicines': 'Manage Medicines',
  'admin-categories': 'Manage Categories',
  'admin-personal-edit': 'Personal Edit',
};

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => isLoggedIn());
  const [adminUnlocked, setAdminUnlocked] = useState(() => isAdminAuthenticated());
  const [activePage, setActivePage] = useState('dashboard');
  const [previousPage, setPreviousPage] = useState('search');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwdModalMode, setPwdModalMode] = useState(null);
  const [apiError, setApiError] = useState('');
  const [stats, setStats] = useState({
    totalMedicines: 0,
    totalBoxes: 0,
    totalCategories: 0,
    totalCombinations: 0,
    totalBrands: 0,
    categoriesWithCounts: [],
  });
  const [selectedIds, setSelectedIds] = useState(() => getSelectedIds());
  const [searchSeed, setSearchSeed] = useState({ query: '', categoryId: '', stamp: 0 });
  const [referenceSource, setReferenceSource] = useState(null);
  const [referenceReturnPage, setReferenceReturnPage] = useState('search');
  const [dataVersion, setDataVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [siteSettings, setSiteSettings] = useState(() => getCachedSiteSettings());

  const shopName = siteSettings?.shopName || 'MUTHU MEDICAL';
  const logoSrc = siteSettings?.logoImagePath
    ? resolveImageUrl(siteSettings.logoImagePath)
    : muruganImg;

  useEffect(() => {
    let active = true;
    fetchSiteSettings()
      .then((fresh) => {
        if (active && fresh) setSiteSettings(fresh);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.title = `${shopName} — Medicine Inventory & Product Finder`;
  }, [shopName]);

  const handleLogout = useCallback(() => {
    logoutAll();
    setAuthenticated(false);
    setAdminUnlocked(false);
    setActivePage('dashboard');
    setSidebarOpen(false);
    setApiError('');
  }, []);

  const refreshData = useCallback(async ({ checkForAppUpdate = false } = {}) => {
    if (!isLoggedIn()) return;
    setIsRefreshing(true);
    try {
      // When the user clicks the topbar Refresh button, check if Vercel has a newer build
      // and reload automatically so code updates appear without closing/reopening the app.
      if (checkForAppUpdate && typeof window !== 'undefined') {
        try {
          const currentScript = document
            .querySelector('script[type="module"][src*="/assets/"]')
            ?.getAttribute('src');
          if (currentScript) {
            const resp = await fetch(`/?mm_v=${Date.now()}`, { cache: 'no-store' });
            if (resp.ok) {
              const html = await resp.text();
              const match = html.match(/src="(\/assets\/[^"]+\.js)"/);
              const latestScript = match?.[1];
              if (latestScript && latestScript !== currentScript) {
                window.location.reload();
                return;
              }
            }
          }
        } catch {
          // Ignore update-check failure and still refresh live cloud data below
        }
      }

      setApiError('');
      const [freshStats, freshSettings] = await Promise.all([
        fetchDashboardStats(),
        fetchSiteSettings().catch(() => null),
      ]);
      setStats(freshStats);
      if (freshSettings) setSiteSettings(freshSettings);

      // Prune stale/orphaned selected IDs whose medicines were removed from SQL Server
      const storedIds = getSelectedIds();
      if (storedIds.length > 0) {
        const validItems = await fetchMedicinesByIds(storedIds);
        const validIds = validItems.map((m) => m.medicineId);
        if (validIds.length !== storedIds.length) {
          saveSelectedIds(validIds);
        }
        setSelectedIds(validIds);
      } else {
        setSelectedIds([]);
      }
      setDataVersion((v) => v + 1);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
      } else {
        setApiError(
          err.message || 'Cannot connect to backend API. Ensure ASP.NET Core server is running on port 5296.'
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (authenticated) {
      refreshData();
    }
  }, [authenticated, refreshData]);

  function handleToggleSelect(medicineId) {
    setSelectedIds((prev) => {
      const next = prev.includes(medicineId)
        ? prev.filter((id) => id !== medicineId)
        : [...prev, medicineId];
      saveSelectedIds(next);
      return next;
    });
  }

  function handleClearAllSelected() {
    saveSelectedIds([]);
    setSelectedIds([]);
  }

  function navigate(nextPage) {
    if (nextPage === 'selected' && activePage !== 'selected') {
      setPreviousPage(activePage);
    }
    setActivePage(nextPage);
  }

  function handleSearchFromDashboard(query) {
    setSearchSeed({ query, categoryId: '', stamp: Date.now() });
    navigate('search');
  }

  function handleCategoryFromDashboard(categoryId) {
    setSearchSeed({ query: '', categoryId: String(categoryId), stamp: Date.now() });
    navigate('search');
  }

  if (!authenticated) {
    return (
      <LoginPage
        siteSettings={siteSettings}
        onLoginSuccess={() => {
          setAuthenticated(true);
          setActivePage('dashboard');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isAdminUnlocked={adminUnlocked}
        onUnlockAdmin={() => setAdminUnlocked(true)}
        onLockAdmin={() => {
          lockAdminSession();
          setAdminUnlocked(false);
          if (activePage.startsWith('admin-')) setActivePage('dashboard');
        }}
        onOpenAdminPasswordChange={() => setPwdModalMode('admin')}
        siteSettings={siteSettings}
      />

      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <div className="topbar-brand">
              <img src={logoSrc} alt={shopName} className="topbar-logo" />
              <div className="topbar-title-group">
                <div className="topbar-title">{shopName}</div>
                <div className="topbar-page-label">
                  {PAGE_LABELS[activePage] || 'Dashboard'}
                </div>
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => refreshData({ checkForAppUpdate: true })}
              disabled={isRefreshing}
              title="Refresh latest updates, inventory & images"
              aria-label="Refresh latest data and updates"
            >
              <RefreshCw size={16} className={isRefreshing ? 'spin' : ''} />
              <span className="hide-sm">{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm view-selected-btn"
              onClick={() => navigate('selected')}
              title="View selected products"
            >
              <Eye size={16} />
              <span>View</span>
              <span className="view-count-pill">{selectedIds.length}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPwdModalMode('login')}
              title="Change login password"
            >
              <KeyRound size={16} />
              <span className="hide-sm">Password</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLogout}
              title="Logout"
            >
              <LogOut size={16} />
              <span className="hide-sm">Logout</span>
            </button>
          </div>
        </header>

        <main
          className={`app-content ${activePage === 'selected' ? 'app-content-wide' : ''}`}
        >
          {apiError && (
            <div className="alert alert-error" style={{ marginBottom: 18 }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{apiError}</span>
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              stats={stats}
              siteSettings={siteSettings}
              onSearchSubmit={handleSearchFromDashboard}
              onSelectCategory={handleCategoryFromDashboard}
              onOpenDirectory={(mode) => navigate(`directory-${mode}`)}
            />
          )}

          {(activePage === 'directory-products' ||
            activePage === 'directory-combinations' ||
            activePage === 'directory-brands') && (
            <DirectoryPage
              mode={
                activePage === 'directory-combinations'
                  ? 'combinations'
                  : activePage === 'directory-brands'
                    ? 'brands'
                    : 'products'
              }
              dataVersion={dataVersion}
              onBack={() => navigate('dashboard')}
            />
          )}

          {(activePage === 'search' ||
            activePage === 'search-combination' ||
            activePage === 'search-purpose') && (
            <SearchPage
              key={`${activePage}-${searchSeed.stamp}`}
              searchMode={
                activePage === 'search-combination'
                  ? 'combination'
                  : activePage === 'search-purpose'
                    ? 'purpose'
                    : 'name'
              }
              initialQuery={activePage === 'search' ? searchSeed.query : ''}
              initialCategoryId={activePage === 'search' ? searchSeed.categoryId : ''}
              dataVersion={dataVersion}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onOpenViewPage={() => navigate('selected')}
              onOpenReference={(item) => {
                setReferenceReturnPage(activePage);
                setReferenceSource(item);
                navigate('reference');
              }}
            />
          )}

          {activePage === 'reference' && referenceSource && (
            <ReferencePage
              sourceMedicine={referenceSource}
              selectedIds={selectedIds}
              dataVersion={dataVersion}
              onToggleSelect={handleToggleSelect}
              onOpenViewPage={() => navigate('selected')}
              onBack={() => navigate(referenceReturnPage || 'search')}
            />
          )}

          {activePage === 'selected' && (
            <SelectedViewPage
              selectedIds={selectedIds}
              dataVersion={dataVersion}
              onBack={() => navigate(previousPage || 'search')}
              onRemoveOne={handleToggleSelect}
              onClearAll={handleClearAllSelected}
              onGoToSearch={() => navigate('search')}
            />
          )}

          {adminUnlocked && activePage === 'admin-dashboard' && (
            <AdminDashboardPage
              stats={stats}
              onNavigate={navigate}
              onOpenAdminPasswordChange={() => setPwdModalMode('admin')}
            />
          )}

          {adminUnlocked && activePage === 'admin-add-box' && (
            <AddStorageBoxPage
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}

          {adminUnlocked && activePage === 'admin-edit-box' && (
            <EditStorageBoxPage
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}

          {adminUnlocked && activePage === 'admin-delete-box' && (
            <DeleteStorageBoxPage
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}

          {adminUnlocked && activePage === 'admin-manage-medicines' && (
            <ManageMedicinesPage
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}

          {adminUnlocked && activePage === 'admin-categories' && (
            <ManageCategoriesPage
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}

          {adminUnlocked && activePage === 'admin-personal-edit' && (
            <PersonalEditPage
              siteSettings={siteSettings}
              onSettingsChanged={setSiteSettings}
              dataVersion={dataVersion}
              onDataChanged={refreshData}
            />
          )}
        </main>
      </div>

      {pwdModalMode && (
        <ChangePasswordModal
          mode={pwdModalMode}
          onClose={() => setPwdModalMode(null)}
        />
      )}

      <MedicalChatbot />
    </div>
  );
}
