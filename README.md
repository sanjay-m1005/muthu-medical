# MUTHU MEDICAL — Medicine Inventory & Product Finder

Full-stack medicine inventory and storage-box finder built for a medical shop with **2,000+ medicines**.

## Core Architecture Rule
**ONE Storage Box = ONE Original Photograph + MULTIPLE Medicine Entries.**
- Example: `DOLO BOX` → `TELMA 40`, `PAN 40`, `TAZLOC 40`, `GLYCOMET 500`, `DOLO 650`.
- Searching any medicine opens its details modal: **Box Photo (LEFT)** + **Medicine Details (RIGHT)**.
- Selecting medicines and opening **View** shows **exact 4 cards per desktop row** with ONLY the storage box photograph and selected medicine name.

## Tech Stack
- **Frontend:** React (Vite), CSS, `lucide-react` (`frontend/`)
- **Backend:** C#, ASP.NET Core Web API (`net11.0`), Entity Framework Core, JWT Auth (`backend/`)
- **Database:** Microsoft SQL Server (`.\SQLEXPRESS` → `MuthuMedicalV3Db`)
- **Image Storage:** Local disk during dev (`backend/wwwroot/uploads/boxes/`), Cloudflare R2 ready for production

## Local Development Setup

### 1. Start Backend API (`http://localhost:5296`)
```powershell
cd backend
dotnet ef database update
dotnet run --launch-profile http
```

### 2. Start React Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev -- --port 5173
```

### Initial Passwords (stored PBKDF2-hashed in SQL Server)
- **Shop Login Password:** `4`
- **Admin Menu Password:** `123`

Change both immediately from the app after setup.
