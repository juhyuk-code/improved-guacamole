# Quick Setup Guide

## Step-by-Step Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up PostgreSQL Database

**Option A: Using Docker**
```bash
docker run --name threads-postgres \
  -e POSTGRES_PASSWORD=yourpassword \
  -e POSTGRES_DB=threads_automation \
  -p 5432:5432 \
  -d postgres:15
```

**Option B: Local PostgreSQL**
- Install PostgreSQL on your system
- Create a database named `threads_automation`

### 3. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/threads_automation"
PORT=3000
SESSION_SECRET=generate-a-random-string-here
THREADS_APP_ID=your-meta-app-id
THREADS_APP_SECRET=your-meta-app-secret
THREADS_REDIRECT_URI=http://localhost:3000/api/auth/callback
FRONTEND_URL=http://localhost:5173
```

### 4. Get Meta Developer Credentials

1. Go to https://developers.facebook.com/
2. Click "My Apps" → "Create App"
3. Choose "Consumer" app type
4. Fill in app details and create
5. In the left sidebar, click "+ Add Product"
6. Add "Threads" product
7. Go to Threads → Settings
8. Add OAuth Redirect URI: `http://localhost:3000/api/auth/callback`
9. Copy your App ID and App Secret to `.env`

### 5. Initialize Database

```bash
cd backend
npx prisma migrate dev --name init
npx prisma generate
cd ..
```

### 6. Start the Application

```bash
npm run dev
```

Visit http://localhost:5173 to see the app!

## Verification Checklist

- [ ] PostgreSQL is running
- [ ] `.env` file is configured with all values
- [ ] Database migrations completed successfully
- [ ] Backend server starts without errors (port 3000)
- [ ] Frontend loads in browser (port 5173)
- [ ] Can click "Login with Threads" and see Meta OAuth page

## Common Issues

**"Cannot connect to database"**
- Check PostgreSQL is running: `docker ps` or `pg_isready`
- Verify DATABASE_URL format is correct

**"Invalid client credentials"**
- Double-check THREADS_APP_ID and THREADS_APP_SECRET
- Make sure there are no extra spaces in `.env`

**"Redirect URI mismatch"**
- Verify THREADS_REDIRECT_URI matches exactly in both `.env` and Meta Developer Console
- Must include protocol (http://) and full path

## Next Steps

1. Test login with your Threads account
2. Create a test automation with low limits
3. Monitor the activity logs
4. Review the backend logs for scheduler activity

## Development Tips

- Backend logs show scheduler runs every 5 minutes
- Use Prisma Studio to view database: `npm run prisma:studio --workspace=backend`
- Check browser console for frontend errors
- Activity logs show automation execution results
