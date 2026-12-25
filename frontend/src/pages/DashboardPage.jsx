import { useState } from 'react';
import { Search, Pill, FlaskConical, Building2 } from 'lucide-react';
import muruganImg from '../assets/murugan.jpg';
import { resolveImageUrl } from '../services/inventoryService';
import { getCategoryStyle } from '../utils/categoryColors';
import './DashboardPage.css';

export default function DashboardPage({
  stats,
  siteSettings,
  onSearchSubmit,
  onSelectCategory,
  onOpenDirectory,
}) {
  const [query, setQuery] = useState('');
  const shopName = siteSettings?.shopName || 'MUTHU MEDICAL';
  const logoSrc = siteSettings?.logoImagePath
    ? resolveImageUrl(siteSettings.logoImagePath)
    : muruganImg;

  function handleSearch(e) {
    e.preventDefault();
    onSearchSubmit(query.trim());
  }

  return (
    <div>
      {/* Brand Header Banner */}
      <section className="dashboard-hero">
        <div className="hero-brand">
          <div className="hero-logo-wrap">
            <img src={logoSrc} alt={`${shopName} Logo`} className="hero-logo" />
          </div>
          <div>
            <h1 className="hero-title">{shopName}</h1>
            <p className="hero-subtitle">
              Search medicines quickly &amp; locate the exact storage box
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="hero-search-form">
          <div className="hero-search-wrap">
            <Search size={18} className="hero-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="hero-search-input"
              placeholder="Search medicine, composition, or brand..."
              value={query}
              onFocus={() => onSearchSubmit(query.trim().toUpperCase())}
              onClick={() => onSearchSubmit(query.trim().toUpperCase())}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setQuery(next);
                onSearchSubmit(next.trim());
              }}
            />
          </div>
          <button type="submit" className="hero-search-btn">
            Search
          </button>
        </form>
      </section>

      {/* Summary Counts (clickable A–Z lists) */}
      <section className="stats-grid" aria-label="Inventory summary">
        <button
          type="button"
          className="stat-card stat-card-btn"
          onClick={() => onOpenDirectory('products')}
          title="View all products A–Z"
        >
          <div className="stat-icon">
            <Pill size={24} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="stat-value">{stats.totalMedicines}</div>
            <div className="stat-label">Total Products</div>
          </div>
        </button>

        <button
          type="button"
          className="stat-card stat-card-btn"
          onClick={() => onOpenDirectory('combinations')}
          title="View all unique combinations A–Z"
        >
          <div className="stat-icon green">
            <FlaskConical size={24} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="stat-value">{stats.totalCombinations ?? 0}</div>
            <div className="stat-label">All Combinations</div>
          </div>
        </button>

        <button
          type="button"
          className="stat-card stat-card-btn"
          onClick={() => onOpenDirectory('brands')}
          title="View all unique brands A–Z"
        >
          <div className="stat-icon blue">
            <Building2 size={24} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="stat-value">{stats.totalBrands ?? 0}</div>
            <div className="stat-label">All Brands</div>
          </div>
        </button>
      </section>

      {/* 17 Product Category Cards */}
      <section aria-label="Product categories">
        <div className="section-header">
          <h2 className="section-title">Product Categories</h2>
          <span className="section-note">
            Click any category to search its medicines
          </span>
        </div>

        <div className="category-grid">
          {stats.categoriesWithCounts.map((cat) => {
            const catStyle = getCategoryStyle(cat.name);
            return (
              <button
                key={cat.id}
                type="button"
                className="category-card"
                style={{
                  background: catStyle.bg,
                  borderColor: catStyle.border,
                }}
                onClick={() => onSelectCategory(cat.id)}
              >
                <div className="category-img-wrap">
                  <img
                    src={resolveImageUrl(cat.imagePath)}
                    alt={cat.name}
                    className="category-img"
                    loading="lazy"
                  />
                </div>
                <div className="category-meta">
                  <span className="category-name">{cat.name}</span>
                  <span
                    className="category-count-badge"
                    style={{
                      background: catStyle.badgeBg,
                      color: catStyle.badgeText,
                    }}
                  >
                    {cat.count}
                  </span>
                </div>
                <span className="category-sub">
                  {cat.count === 1 ? '1 item' : `${cat.count} items`}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
