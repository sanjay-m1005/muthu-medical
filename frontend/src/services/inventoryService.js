// MUTHU MEDICAL — Live ASP.NET Core Web API + SQL Server Service Layer
// All inventory data, passwords, and box photo paths live in SQL Server (MuthuMedicalV3Db).

const TOKEN_KEYS = {
  staff: 'mm_staff_jwt',
  admin: 'mm_admin_jwt',
  selected: 'mm_selected_ids_v2',
};

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/**
 * Resolves box/category image URLs safely across local dev and separate cloud domains:
 *  - Full HTTPS URLs (Cloudflare R2, CDN) and blob/data previews -> untouched
 *  - Backend-served /uploads/... paths -> prefixed with VITE_API_URL in production
 *  - Frontend public assets (/categories/..., /sample-boxes/...) -> untouched
 */
export function resolveImageUrl(path) {
  if (!path) return '';
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  if (path.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${path}`;
  }
  return path;
}

function getToken(preferAdmin = false) {
  if (preferAdmin) {
    return sessionStorage.getItem(TOKEN_KEYS.admin) || sessionStorage.getItem(TOKEN_KEYS.staff);
  }
  return sessionStorage.getItem(TOKEN_KEYS.staff) || sessionStorage.getItem(TOKEN_KEYS.admin);
}

async function apiFetch(path, options = {}, { useAdminToken = false } = {}) {
  const token = getToken(useAdminToken);
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  // Only set JSON content type when body is NOT FormData
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.message) message = data.message;
      else if (data?.title) message = data.title;
    } catch {
      // Keep default status message
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) return null;
  return response.json();
}

/* ---------------- AUTHENTICATION ---------------- */
export function warmUpApi() {
  // Silently wakes up the free-tier Render backend while the user is typing their password
  fetch(`${API_BASE}/api/health`, { method: 'GET', cache: 'no-store' }).catch(() => {});
}

export function isLoggedIn() {
  return Boolean(sessionStorage.getItem(TOKEN_KEYS.staff));
}

export function isAdminAuthenticated() {
  return Boolean(sessionStorage.getItem(TOKEN_KEYS.admin));
}

export function logoutAll() {
  sessionStorage.removeItem(TOKEN_KEYS.staff);
  sessionStorage.removeItem(TOKEN_KEYS.admin);
}

export function lockAdminSession() {
  sessionStorage.removeItem(TOKEN_KEYS.admin);
}

export async function loginWithPassword(password) {
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    sessionStorage.setItem(TOKEN_KEYS.staff, res.token);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || 'Incorrect password.' };
  }
}

export async function unlockAdminWithPassword(password) {
  try {
    const res = await apiFetch('/api/auth/admin-unlock', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    sessionStorage.setItem(TOKEN_KEYS.admin, res.token);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || 'Incorrect admin password.' };
  }
}

export async function changeLoginPassword(currentPassword, newPassword) {
  try {
    const res = await apiFetch('/api/auth/change-login-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return { ok: true, message: res.message };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function changeAdminPassword(currentPassword, newPassword) {
  try {
    const res = await apiFetch(
      '/api/auth/change-admin-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      { useAdminToken: true }
    );
    return { ok: true, message: res.message };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------------- DASHBOARD & CATEGORIES ---------------- */
function normalizeCategory(c) {
  return {
    id: c.categoryId,
    categoryId: c.categoryId,
    name: c.categoryName,
    imagePath: c.imagePath,
    count: c.medicineCount ?? 0,
  };
}

export async function fetchDashboardStats() {
  const data = await apiFetch('/api/dashboard');
  return {
    totalMedicines: data.totalMedicines,
    totalBoxes: data.totalBoxes,
    totalCategories: data.totalCategories,
    totalCombinations: data.totalCombinations ?? 0,
    totalBrands: data.totalBrands ?? 0,
    categoriesWithCounts: (data.categories || []).map(normalizeCategory),
  };
}

export async function fetchCategories() {
  const data = await apiFetch('/api/categories');
  return (data || []).map(normalizeCategory);
}

export async function addCategory(categoryName) {
  try {
    const cat = await apiFetch(
      '/api/categories',
      {
        method: 'POST',
        body: JSON.stringify({ categoryName: categoryName.trim().toUpperCase() }),
      },
      { useAdminToken: true }
    );
    return { ok: true, category: normalizeCategory(cat) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function updateCategory(categoryId, categoryName) {
  try {
    const cat = await apiFetch(
      `/api/categories/${categoryId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ categoryName: categoryName.trim().toUpperCase() }),
      },
      { useAdminToken: true }
    );
    return { ok: true, category: normalizeCategory(cat) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function deleteCategorySafe(categoryId, reassignToId = '') {
  try {
    const qs = reassignToId ? `?reassignToId=${encodeURIComponent(reassignToId)}` : '';
    const res = await apiFetch(
      `/api/categories/${categoryId}${qs}`,
      { method: 'DELETE' },
      { useAdminToken: true }
    );
    return { ok: true, reassignedCount: res.reassignedCount ?? 0 };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------------- STORAGE BOXES ---------------- */
export async function fetchStorageBoxes(q = '') {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return apiFetch(`/api/storage-boxes${qs}`);
}

export async function fetchStorageBoxDetail(boxId) {
  return apiFetch(`/api/storage-boxes/${boxId}`);
}

export async function fetchCloudUsage() {
  return apiFetch('/api/storage-boxes/cloud-usage', {}, { useAdminToken: true });
}

export async function addStorageBoxWithMedicines({
  boxName,
  imageFile,
  originalFileSizeBytes = null,
  medicines,
}) {
  try {
    const formData = new FormData();
    formData.append('boxName', boxName.trim().toUpperCase());
    formData.append('image', imageFile);
    if (Number.isFinite(originalFileSizeBytes) && originalFileSizeBytes > 0) {
      formData.append('originalFileSizeBytes', String(Math.round(originalFileSizeBytes)));
    }
    formData.append(
      'medicinesJson',
      JSON.stringify(
        medicines.map((m) => ({
          medicineName: m.medicineName.trim().toUpperCase(),
          categoryId: Number(m.categoryId),
          brandName: (m.brandName || '').trim().toUpperCase(),
          combination: (m.combination || '').trim().toUpperCase(),
          purpose: (m.purpose || '').trim().toUpperCase(),
          quantity: (m.quantity || '').trim().toUpperCase(),
        }))
      )
    );

    const detail = await apiFetch(
      '/api/storage-boxes',
      { method: 'POST', body: formData },
      { useAdminToken: true }
    );
    return { ok: true, box: detail, medicinesCount: detail.medicines?.length ?? 0 };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function updateStorageBox(
  boxId,
  { boxName, imageFile, originalFileSizeBytes = null }
) {
  try {
    const formData = new FormData();
    formData.append('boxName', boxName.trim().toUpperCase());
    if (imageFile) {
      formData.append('image', imageFile);
      if (Number.isFinite(originalFileSizeBytes) && originalFileSizeBytes > 0) {
        formData.append('originalFileSizeBytes', String(Math.round(originalFileSizeBytes)));
      }
    }
    const updated = await apiFetch(
      `/api/storage-boxes/${boxId}`,
      { method: 'PUT', body: formData },
      { useAdminToken: true }
    );
    return { ok: true, box: updated };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function deleteStorageBox(boxId) {
  try {
    const res = await apiFetch(
      `/api/storage-boxes/${boxId}`,
      { method: 'DELETE' },
      { useAdminToken: true }
    );
    return { ok: true, deletedMedicines: res.deletedMedicines ?? 0 };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------------- MEDICINES ---------------- */
export async function searchMedicines(query = '', categoryId = '', limit = 150, filters = {}) {
  const params = new URLSearchParams();
  const name = (filters.name || '').trim().toUpperCase();
  const combination = (filters.combination || '').trim().toUpperCase();
  const purpose = (filters.purpose || '').trim().toUpperCase();
  const general = (query || '').trim().toUpperCase();

  if (name) params.set('name', name);
  else if (combination) params.set('combination', combination);
  else if (purpose) params.set('purpose', purpose);
  else if (general) params.set('q', general);

  if (categoryId) params.set('categoryId', String(categoryId));
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/search?${params.toString()}`);
}

export async function fetchMedicineSuggestions(query = '', categoryId = '', limit = 20) {
  const q = (query || '').trim().toUpperCase();
  if (!q) return [];
  const params = new URLSearchParams();
  params.set('q', q);
  if (categoryId) params.set('categoryId', String(categoryId));
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/suggest?${params.toString()}`);
}

export async function fetchCombinationSuggestions(query = '', limit = 20) {
  const q = (query || '').trim().toUpperCase();
  if (!q) return [];
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/suggest-combinations?${params.toString()}`);
}

export async function fetchPurposeSuggestions(query = '', limit = 20) {
  const q = (query || '').trim().toUpperCase();
  if (!q) return [];
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/suggest-purposes?${params.toString()}`);
}

export async function fetchBrandSuggestions(query = '', limit = 20) {
  const q = (query || '').trim().toUpperCase();
  if (!q) return [];
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/suggest-brands?${params.toString()}`);
}

export async function fetchProductsDirectory() {
  return apiFetch('/api/medicines/directory/products');
}

export async function fetchCombinationsDirectory() {
  return apiFetch('/api/medicines/directory/combinations');
}

export async function fetchBrandsDirectory() {
  return apiFetch('/api/medicines/directory/brands');
}

export async function fetchMedicinesByIds(ids = []) {
  if (!ids.length) return [];
  const cleanIds = ids.filter((id) => Number.isFinite(Number(id)) && Number(id) > 0);
  if (!cleanIds.length) return [];
  return apiFetch(`/api/medicines/by-ids?ids=${cleanIds.join(',')}`);
}

export async function fetchMedicineReferences(medicineId, limit = 100) {
  return apiFetch(`/api/medicines/references?medicineId=${encodeURIComponent(medicineId)}&limit=${limit}`);
}

export async function addMedicineToBox(boxId, entry) {
  try {
    const med = await apiFetch(
      `/api/medicines/box/${boxId}`,
      {
        method: 'POST',
        body: JSON.stringify({
          medicineName: entry.medicineName.trim().toUpperCase(),
          categoryId: Number(entry.categoryId),
          brandName: (entry.brandName || '').trim().toUpperCase(),
          combination: (entry.combination || '').trim().toUpperCase(),
          purpose: (entry.purpose || '').trim().toUpperCase(),
          quantity: (entry.quantity || '').trim().toUpperCase(),
        }),
      },
      { useAdminToken: true }
    );
    return { ok: true, medicine: med };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function updateMedicine(medicineId, updates) {
  try {
    const med = await apiFetch(
      `/api/medicines/${medicineId}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          medicineName: updates.medicineName.trim().toUpperCase(),
          boxId: Number(updates.boxId),
          categoryId: Number(updates.categoryId),
          brandName: (updates.brandName || '').trim().toUpperCase(),
          combination: (updates.combination || '').trim().toUpperCase(),
          purpose: (updates.purpose || '').trim().toUpperCase(),
          quantity: (updates.quantity || '').trim().toUpperCase(),
        }),
      },
      { useAdminToken: true }
    );
    return { ok: true, medicine: med };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function deleteMedicine(medicineId) {
  try {
    await apiFetch(
      `/api/medicines/${medicineId}`,
      { method: 'DELETE' },
      { useAdminToken: true }
    );
    // Clean from Selected View list
    saveSelectedIds(getSelectedIds().filter((id) => id !== medicineId));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/* ---------------- SELECTED PRODUCTS LIST (PER-TAB UI STATE) ---------------- */
export function getSelectedIds() {
  try {
    const raw = localStorage.getItem(TOKEN_KEYS.selected);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveSelectedIds(ids) {
  localStorage.setItem(TOKEN_KEYS.selected, JSON.stringify(ids));
}

const SELECTED_QTY_KEY = 'mm_selected_qty_v1';

export function getSelectedQuantities() {
  try {
    const raw = localStorage.getItem(SELECTED_QTY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSelectedQuantities(map) {
  try {
    localStorage.setItem(SELECTED_QTY_KEY, JSON.stringify(map || {}));
  } catch {
    // ignore storage errors
  }
}

/* ---------------- CHATBOT (LIVE SQL SERVER INVENTORY) ---------------- */
export async function queryAssistant(message) {
  return apiFetch('/api/assistant/query', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

/* ---------------- PERSONAL EDIT / SITE BRANDING SETTINGS ---------------- */
const SETTINGS_CACHE_KEY = 'mm_site_settings_cache_v1';

export const DEFAULT_SITE_SETTINGS = {
  shopName: 'MUTHU MEDICAL',
  logoImagePath: null,
  loginBackgroundPath: null,
};

export function getCachedSiteSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return { ...DEFAULT_SITE_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      shopName: parsed?.shopName || 'MUTHU MEDICAL',
      logoImagePath: parsed?.logoImagePath || null,
      loginBackgroundPath: parsed?.loginBackgroundPath || null,
    };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

export function saveCachedSiteSettings(settings) {
  const clean = {
    shopName: settings?.shopName || 'MUTHU MEDICAL',
    logoImagePath: settings?.logoImagePath || null,
    loginBackgroundPath: settings?.loginBackgroundPath || null,
  };
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export async function fetchSiteSettings() {
  const res = await fetch(`${API_BASE}/api/settings`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load site settings.');
  const data = await res.json();
  return saveCachedSiteSettings(data);
}

export async function updateShopName(shopName) {
  try {
    const data = await apiFetch(
      '/api/settings/shop-name',
      { method: 'PUT', body: JSON.stringify({ shopName: shopName.trim().toUpperCase() }) },
      { useAdminToken: true }
    );
    return { ok: true, settings: saveCachedSiteSettings(data) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function uploadSiteLogo(imageFile) {
  try {
    const formData = new FormData();
    formData.append('image', imageFile);
    const data = await apiFetch(
      '/api/settings/logo',
      { method: 'PUT', body: formData },
      { useAdminToken: true }
    );
    return { ok: true, settings: saveCachedSiteSettings(data) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function resetSiteLogo() {
  try {
    const data = await apiFetch(
      '/api/settings/logo',
      { method: 'DELETE' },
      { useAdminToken: true }
    );
    return { ok: true, settings: saveCachedSiteSettings(data) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function uploadLoginBackground(imageFile) {
  try {
    const formData = new FormData();
    formData.append('image', imageFile);
    const data = await apiFetch(
      '/api/settings/login-background',
      { method: 'PUT', body: formData },
      { useAdminToken: true }
    );
    return { ok: true, settings: saveCachedSiteSettings(data) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function resetLoginBackground() {
  try {
    const data = await apiFetch(
      '/api/settings/login-background',
      { method: 'DELETE' },
      { useAdminToken: true }
    );
    return { ok: true, settings: saveCachedSiteSettings(data) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function updateCategoryImage(categoryId, imageFile) {
  try {
    const formData = new FormData();
    formData.append('image', imageFile);
    const cat = await apiFetch(
      `/api/categories/${categoryId}/image`,
      { method: 'PUT', body: formData },
      { useAdminToken: true }
    );
    return { ok: true, category: normalizeCategory(cat) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
