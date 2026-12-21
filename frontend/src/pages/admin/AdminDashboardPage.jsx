import {
  Package,
  Pill,
  Tags,
  PackagePlus,
  PackageCheck,
  Trash2,
  TableProperties,
  KeyRound,
} from 'lucide-react';
import './admin.css';

export default function AdminDashboardPage({
  stats,
  onNavigate,
  onOpenAdminPasswordChange,
}) {
  const actions = [
    {
      key: 'admin-add-box',
      title: 'Add Storage Box',
      desc: 'Upload 1 box photo and add multiple medicines using + Next Table.',
      icon: PackagePlus,
    },
    {
      key: 'admin-edit-box',
      title: 'Edit Storage Box',
      desc: 'Rename a box, replace its photo, or update medicines inside it.',
      icon: PackageCheck,
    },
    {
      key: 'admin-delete-box',
      title: 'Delete Storage Box',
      desc: 'Safely delete individual medicines or an entire box with confirmation.',
      icon: Trash2,
      danger: true,
    },
    {
      key: 'admin-manage-medicines',
      title: 'Manage Medicines',
      desc: 'Search, edit, move, or remove individual medicine/table entries.',
      icon: TableProperties,
    },
    {
      key: 'admin-categories',
      title: 'Manage Categories',
      desc: 'Add, rename, view counts, or safely delete product categories.',
      icon: Tags,
    },
    {
      key: 'admin-change-password',
      title: 'Change Admin Password',
      desc: 'Update the password required to unlock the Admin Menu.',
      icon: KeyRound,
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">
            Manage MUTHU MEDICAL storage boxes, photographs, medicines, and categories
          </p>
        </div>
      </div>

      <div className="admin-stats-grid">
        <div className="stat-card">
          <div className="stat-icon green">
            <Package size={24} />
          </div>
          <div>
            <div className="stat-value">{stats.totalBoxes}</div>
            <div className="stat-label">Storage Boxes</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Pill size={24} />
          </div>
          <div>
            <div className="stat-value">{stats.totalMedicines}</div>
            <div className="stat-label">Medicine Entries</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">
            <Tags size={24} />
          </div>
          <div>
            <div className="stat-value">{stats.totalCategories}</div>
            <div className="stat-label">Categories</div>
          </div>
        </div>
      </div>

      <div className="admin-actions-grid">
        {actions.map(({ key, title, desc, icon: Icon, danger }) => (
          <button
            key={key}
            type="button"
            className="admin-action-card"
            onClick={() => {
              if (key === 'admin-change-password') onOpenAdminPasswordChange();
              else onNavigate(key);
            }}
          >
            <div className={`admin-action-icon ${danger ? 'danger' : ''}`}>
              <Icon size={22} />
            </div>
            <h3 style={{ fontSize: '1.05rem' }}>{title}</h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {desc}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
