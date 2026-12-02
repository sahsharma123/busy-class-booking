# **DEMO LOGIN CREDENTIALS**

> **Use these demo accounts to sign in and test both Staff and Instructor roles.**
>
> | Role | Email | Password |
> | --- | --- | --- |
> | **Staff** | `instructor@test.com` | `Test@12345` |
> | **Instructor** | `instructor2@test.com` | `Test@12345` |
>
> ### **LIVE DEPLOYMENT**
> **Live App (Vercel):** https://busy-class-booking.vercel.app

---

# BUSY Class Booking

Full-stack class booking application built with React, Express, PostgreSQL, and Prisma.

## Requirements

- Node.js 20 or newer
- PostgreSQL database (local or hosted)

## Setup

1. Copy `server/.env.example` to `server/.env`, then supply valid PostgreSQL URLs and a strong `JWT_SECRET`.
2. Copy `client/.env.example` to `client/.env`. Keep the default for local development or set `VITE_API_URL` to the deployed API URL, including `/api`.
3. Install dependencies:

   ```powershell
   cd server
   npm install
   npx prisma generate
   npx prisma migrate deploy

   cd ..\client
   npm install
   ```

4. Start the application in separate terminals:

   ```powershell
   cd server
   npm start
   ```

   ```powershell
   cd client
   npm run dev
   ```

The local frontend runs at the URL shown by Vite, normally `http://localhost:5173`.

## Checks

```powershell
cd server
npx prisma validate

cd ..\client
npm run lint
npm run build
```

## Deployment notes

- Set `VITE_API_URL` at frontend build time; do not rely on the localhost fallback in deployment.
- Configure CORS on the server to allow only the deployed frontend origin.
- Never commit `.env` files or database credentials.
