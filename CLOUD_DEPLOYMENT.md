# MUTHU MEDICAL — Live Deployment Checklist (Cloudinary + Azure SQL + Render + Vercel)

Do **not** deploy until local testing succeeds!
Local mode uses `.NET User Secrets` for Cloudinary (`cg7e2och`) and `.\SQLEXPRESS` (`MuthuMedicalV3Db`).

## Architecture (Works Even When Your Personal Laptop Is Switched Off)
- **React Frontend:** Vercel (or Cloudflare Pages) — serves static build via HTTPS.
- **ASP.NET Core Web API:** Render (Docker, `render.yaml`) — runs 24/7 in the cloud.
- **SQL Server Database:** Azure SQL Database Free Offer — stores inventory, hashed passwords, Cloudinary URLs, and image metadata (no binary image blobs!).
- **Image Storage:** Cloudinary (`cg7e2och`, folder `muthu-medical/boxes`) — stores compressed box photos.

## Step 1: Rotate API Secret & Confirm `.gitignore`
1. In Cloudinary (**Settings → API Keys**), regenerate a fresh API Secret (never commit or paste secrets in chat/GitHub).
2. Confirm `.gitignore` excludes `.env*`, `appsettings.Production.json`, `local-backup/`, `backups/`, `*.bak`, and `backend/wwwroot/uploads/boxes/*`.

## Step 2: Create Cloud SQL Server Database (Azure SQL Free Offer)
1. Sign in to **Azure Portal → SQL Databases → Create** and choose **Apply Free Offer**.
2. Set overage behavior to **Auto-pause until next month**.
3. Run `database/schema.sql` against the empty Azure SQL database (creates all tables including the new image metadata columns on `StorageBoxes`).

## Step 3: Deploy Backend API (Render via `render.yaml`)
1. Push your reviewed repo to GitHub and connect it to **Render → New → Blueprint** (reads `render.yaml`).
2. Enter these secret environment variables privately in Render dashboard (never in GitHub):
   - `ConnectionStrings__DefaultConnection` (Azure SQL connection string)
   - `Jwt__Key` (strong random secret, 32+ characters)
   - `ALLOWED_ORIGINS` (your deployed frontend HTTPS URL, e.g. `https://muthu-medical.vercel.app`)
   - `Cloudinary__ApiKey` (your Cloudinary API Key)
   - `Cloudinary__ApiSecret` (your freshly regenerated Cloudinary API Secret)
3. Verify health endpoints:
   - `GET https://<your-api>/api/health` → `{"status":"healthy","storageProvider":"Cloudinary"}`
   - `GET https://<your-api>/api/health/ready` → `{"status":"ready","database":"connected","storageProvider":"Cloudinary"}`

## Step 4: Deploy Frontend (Vercel or Cloudflare Pages)
- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_API_URL=https://<your-render-api-url>` (no trailing slash)
- SPA routing fallback is already configured (`frontend/vercel.json` and `frontend/public/_redirects`).

## Step 5: Final Live Verification
1. Update `ALLOWED_ORIGINS` on Render to match your exact frontend URL.
2. Open the live URL from a **different computer or phone** (with your laptop turned off!).
3. Test: Login, Admin Unlock, Add Box (verify compression + Cloudinary URL + SQL Server metadata), Search, Selected View (4 cards/row), Edit Box photo, Bulk Upload + Retry, Chatbot box photo, Logout.
4. Change default passwords immediately after verification.
