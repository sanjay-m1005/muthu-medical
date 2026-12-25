import { useEffect, useState } from 'react';
import {
  Save,
  UploadCloud,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Store,
  Image as ImageIcon,
  Palette,
  Tags,
} from 'lucide-react';
import muruganImg from '../../assets/murugan.jpg';
import {
  fetchCategories,
  resetLoginBackground,
  resetSiteLogo,
  resolveImageUrl,
  updateCategoryImage,
  updateShopName,
  uploadLoginBackground,
  uploadSiteLogo,
} from '../../services/inventoryService';
import { compressBoxImage, formatFileSize } from '../../utils/imageCompressor';
import { getCategoryStyle } from '../../utils/categoryColors';
import './admin.css';

export default function PersonalEditPage({
  siteSettings,
  onSettingsChanged,
  dataVersion,
  onDataChanged,
}) {
  const [shopNameInput, setShopNameInput] = useState(siteSettings?.shopName || 'MUTHU MEDICAL');
  const [categories, setCategories] = useState([]);
  const [busyKey, setBusyKey] = useState(''); // 'name' | 'logo' | 'bg' | `cat-${id}`
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setShopNameInput(siteSettings?.shopName || 'MUTHU MEDICAL');
  }, [siteSettings?.shopName]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((cats) => {
        if (active) setCategories(cats || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const activeLogoSrc = siteSettings?.logoImagePath
    ? resolveImageUrl(siteSettings.logoImagePath)
    : muruganImg;
  const activeBgSrc = siteSettings?.loginBackgroundPath
    ? resolveImageUrl(siteSettings.loginBackgroundPath)
    : muruganImg;

  async function handleSaveShopName(e) {
    e.preventDefault();
    const cleaned = shopNameInput.trim().toUpperCase();
    if (!cleaned) {
      setMsg({ type: 'error', text: 'Medical shop name cannot be empty.' });
      return;
    }
    setBusyKey('name');
    setMsg({ type: '', text: '' });
    const res = await updateShopName(cleaned);
    setBusyKey('');
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Could not update shop name.' });
      return;
    }
    onSettingsChanged(res.settings);
    setMsg({ type: 'success', text: `Shop name updated to "${res.settings.shopName}" everywhere!` });
  }

  async function handleUploadLogo(e) {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    setBusyKey('logo');
    setMsg({ type: '', text: '' });
    try {
      const compressed = await compressBoxImage(rawFile);
      const res = await uploadSiteLogo(compressed.file);
      if (!res.ok) {
        setMsg({ type: 'error', text: res.error || 'Could not upload logo.' });
      } else {
        onSettingsChanged(res.settings);
        setMsg({
          type: 'success',
          text: `Shop Logo updated! (${formatFileSize(compressed.originalSizeBytes)} → ${formatFileSize(compressed.compressedSizeBytes)})`,
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not process logo image.' });
    } finally {
      setBusyKey('');
    }
  }

  async function handleResetLogo() {
    setBusyKey('logo');
    setMsg({ type: '', text: '' });
    const res = await resetSiteLogo();
    setBusyKey('');
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Could not reset logo.' });
      return;
    }
    onSettingsChanged(res.settings);
    setMsg({ type: 'success', text: 'Logo reset to default image.' });
  }

  async function handleUploadBackground(e) {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    setBusyKey('bg');
    setMsg({ type: '', text: '' });
    try {
      const compressed = await compressBoxImage(rawFile);
      const res = await uploadLoginBackground(compressed.file);
      if (!res.ok) {
        setMsg({ type: 'error', text: res.error || 'Could not upload background image.' });
      } else {
        onSettingsChanged(res.settings);
        setMsg({
          type: 'success',
          text: `Login Background updated! (${formatFileSize(compressed.originalSizeBytes)} → ${formatFileSize(compressed.compressedSizeBytes)})`,
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not process background image.' });
    } finally {
      setBusyKey('');
    }
  }

  async function handleResetBackground() {
    setBusyKey('bg');
    setMsg({ type: '', text: '' });
    const res = await resetLoginBackground();
    setBusyKey('');
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Could not reset background image.' });
      return;
    }
    onSettingsChanged(res.settings);
    setMsg({ type: 'success', text: 'Login background reset to default image.' });
  }

  async function handleCategoryPhotoPick(cat, e) {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    const key = `cat-${cat.id}`;
    setBusyKey(key);
    setMsg({ type: '', text: '' });
    try {
      const compressed = await compressBoxImage(rawFile);
      const res = await updateCategoryImage(cat.id, compressed.file);
      if (!res.ok) {
        setMsg({ type: 'error', text: res.error || `Could not update photo for ${cat.name}.` });
      } else {
        setCategories((prev) =>
          prev.map((c) => (c.id === cat.id ? { ...c, imagePath: res.category.imagePath } : c))
        );
        await onDataChanged();
        setMsg({
          type: 'success',
          text: `Updated "${cat.name}" photo! (${formatFileSize(compressed.originalSizeBytes)} → ${formatFileSize(compressed.compressedSizeBytes)})`,
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not process category photo.' });
    } finally {
      setBusyKey('');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Personal Edit</h1>
          <p className="page-subtitle">
            Customize your shop name, logo, login background photo, and all category images (saved to Cloudinary &amp; Cloud SQL)
          </p>
        </div>
      </div>

      {msg.text && (
        <div
          className={`alert alert-${msg.type === 'error' ? 'error' : 'success'}`}
          style={{ marginBottom: 18 }}
        >
          {msg.type === 'error' ? (
            <AlertCircle size={19} style={{ flexShrink: 0 }} />
          ) : (
            <CheckCircle2 size={19} style={{ flexShrink: 0 }} />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* 1. Medical Shop Name */}
      <section className="card admin-section-card">
        <div className="admin-step-title">
          <Store size={20} color="var(--primary)" />
          <span>1. Medical Shop Name</span>
        </div>
        <form
          onSubmit={handleSaveShopName}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}
        >
          <div className="field" style={{ flex: '1 1 260px' }}>
            <label htmlFor="personal-shop-name">Shop Name (shown on Login, Header, Sidebar &amp; Dashboard)</label>
            <input
              id="personal-shop-name"
              type="text"
              className="input"
              maxLength={120}
              value={shopNameInput}
              onChange={(e) => setShopNameInput(e.target.value.toUpperCase())}
              placeholder="e.g., MUTHU MEDICAL"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: 46 }}
            disabled={busyKey === 'name'}
          >
            {busyKey === 'name' ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
            <span>{busyKey === 'name' ? 'Saving...' : 'Save Name'}</span>
          </button>
        </form>
      </section>

      {/* 2. Shop Logo & 3. Login Background Image */}
      <div className="box-top-grid" style={{ marginBottom: 20 }}>
        {/* Logo Card */}
        <section className="card admin-section-card" style={{ marginBottom: 0 }}>
          <div className="admin-step-title">
            <Palette size={20} color="var(--primary)" />
            <span>2. Shop Logo</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <img
              src={activeLogoSrc}
              alt="Shop logo preview"
              style={{
                width: 88,
                height: 88,
                borderRadius: '50%',
                objectFit: 'cover',
                objectPosition: 'center 18%',
                border: '3px solid var(--primary)',
                background: '#fff',
                flexShrink: 0,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 180 }}>
              <input
                id="personal-logo-input"
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                disabled={busyKey === 'logo'}
                onChange={handleUploadLogo}
              />
              <label
                htmlFor="personal-logo-input"
                className="btn btn-primary btn-sm"
                style={{ cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                {busyKey === 'logo' ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
                <span>{busyKey === 'logo' ? 'Uploading...' : 'Upload New Logo'}</span>
              </label>

              {siteSettings?.logoImagePath && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={busyKey === 'logo'}
                  onClick={handleResetLogo}
                >
                  <RotateCcw size={14} />
                  <span>Reset Default</span>
                </button>
              )}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Auto-compressed &amp; shown on Login, Sidebar, Topbar &amp; Dashboard
              </span>
            </div>
          </div>
        </section>

        {/* Login Background Card */}
        <section className="card admin-section-card" style={{ marginBottom: 0 }}>
          <div className="admin-step-title">
            <ImageIcon size={20} color="var(--primary)" />
            <span>3. Login Page Background Image</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <img
              src={activeBgSrc}
              alt="Login background preview"
              style={{
                width: 112,
                height: 82,
                borderRadius: 12,
                objectFit: 'cover',
                objectPosition: 'center 20%',
                border: '2px solid var(--border-strong)',
                background: '#fff',
                flexShrink: 0,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 180 }}>
              <input
                id="personal-bg-input"
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                disabled={busyKey === 'bg'}
                onChange={handleUploadBackground}
              />
              <label
                htmlFor="personal-bg-input"
                className="btn btn-primary btn-sm"
                style={{ cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                {busyKey === 'bg' ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
                <span>{busyKey === 'bg' ? 'Uploading...' : 'Upload Background'}</span>
              </label>

              {siteSettings?.loginBackgroundPath && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={busyKey === 'bg'}
                  onClick={handleResetBackground}
                >
                  <RotateCcw size={14} />
                  <span>Reset Default</span>
                </button>
              )}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Auto-compressed &amp; shown on your Login screen across phone &amp; laptop
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 4. All Category Images */}
      <section className="card admin-section-card">
        <div className="admin-step-title">
          <Tags size={20} color="var(--primary)" />
          <span>4. Edit Category Images ({categories.length})</span>
        </div>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
          Click <strong>Change Photo</strong> on any category to upload your own image — it is automatically compressed and updated on your Dashboard immediately.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: 14,
          }}
        >
          {categories.map((cat) => {
            const catStyle = getCategoryStyle(cat.name);
            const isBusy = busyKey === `cat-${cat.id}`;
            const inputId = `cat-img-upload-${cat.id}`;
            return (
              <div
                key={cat.id}
                style={{
                  background: catStyle.bg,
                  border: `1.5px solid ${catStyle.border}`,
                  borderRadius: 14,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <img
                  src={resolveImageUrl(cat.imagePath)}
                  alt={cat.name}
                  style={{
                    width: '100%',
                    height: 105,
                    objectFit: 'cover',
                    borderRadius: 10,
                    background: '#ffffff',
                    border: '1px solid var(--border)',
                  }}
                />
                <strong style={{ fontSize: '0.92rem', color: 'var(--text)' }}>
                  {cat.name}
                </strong>
                <input
                  id={inputId}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={isBusy}
                  onChange={(e) => handleCategoryPhotoPick(cat, e)}
                />
                <label
                  htmlFor={inputId}
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', justifyContent: 'center', cursor: 'pointer' }}
                >
                  {isBusy ? <Loader2 size={14} className="spin" /> : <UploadCloud size={14} />}
                  <span>{isBusy ? 'Saving...' : 'Change Photo'}</span>
                </label>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
