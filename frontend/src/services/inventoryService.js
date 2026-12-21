// MUTHU MEDICAL — Live ASP.NET Core Web API + SQL Server Service Layer
// All inventory data, passwords, and box photo paths live in SQL Server (MuthuMedicalV3Db).

const TOKEN_KEYS = {
  staff: 'mm_staff_jwt',
  admin: 'mm_admin_jwt',
  selected: 'mm_selected_ids_v2',
};

const API_BASE = import.meta.env.VITE_API_URL || '';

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
        body: JSON.stringify({ categoryName }),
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
        body: JSON.stringify({ categoryName }),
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

export async function addStorageBoxWithMedicines({ boxName, imageFile, medicines }) {
  try {
    const formData = new FormData();
    formData.append('boxName', boxName.trim());
    formData.append('image', imageFile);
    formData.append(
      'medicinesJson',
      JSON.stringify(
        medicines.map((m) => ({
          medicineName: m.medicineName.trim(),
          categoryId: Number(m.categoryId),
          brandName: (m.brandName || '').trim(),
          combination: (m.combination || '').trim(),
          purpose: (m.purpose || '').trim(),
          quantity: (m.quantity || '').trim(),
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

export async function updateStorageBox(boxId, { boxName, imageFile }) {
  try {
    const formData = new FormData();
    formData.append('boxName', boxName.trim());
    if (imageFile) {
      formData.append('image', imageFile);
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
export async function searchMedicines(query = '', categoryId = '', limit = 150) {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (categoryId) params.set('categoryId', String(categoryId));
  params.set('limit', String(limit));
  return apiFetch(`/api/medicines/search?${params.toString()}`);
}

export async function fetchMedicinesByIds(ids = []) {
  if (!ids.length) return [];
  const cleanIds = ids.filter((id) => Number.isFinite(Number(id)) && Number(id) > 0);
  if (!cleanIds.length) return [];
  return apiFetch(`/api/medicines/by-ids?ids=${cleanIds.join(',')}`);
}

export async function addMedicineToBox(boxId, entry) {
  try {
    const med = await apiFetch(
      `/api/medicines/box/${boxId}`,
      {
        method: 'POST',
        body: JSON.stringify({
          medicineName: entry.medicineName.trim(),
          categoryId: Number(entry.categoryId),
          brandName: (entry.brandName || '').trim(),
          combination: (entry.combination || '').trim(),
          purpose: (entry.purpose || '').trim(),
          quantity: (entry.quantity || '').trim(),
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
          medicineName: updates.medicineName.trim(),
          boxId: Number(updates.boxId),
          categoryId: Number(updates.categoryId),
          brandName: (updates.brandName || '').trim(),
          combination: (updates.combination || '').trim(),
          purpose: (updates.purpose || '').trim(),
          quantity: (updates.quantity || '').trim(),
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

/* ---------------- CHATBOT (LIVE SQL SERVER INVENTORY) ---------------- */
export async function queryAssistant(message) {
  return apiFetch('/api/assistant/query', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}
