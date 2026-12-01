# BUSY Class Booking — Client

React + Vite frontend for the BUSY Class Booking studio management application.

## Tech Stack

- React 19 + Vite
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router (`react-router-dom`)
- Axios
- Lucide React icons

## Requirements

- Node.js 20 or newer
- Running BUSY Class Booking backend server (`../server`)

## Setup

1. Copy `.env.example` to `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Configure `VITE_API_URL` in `.env` (defaults to `http://localhost:5000/api` for local development).

3. Install dependencies:

   ```powershell
   npm install
   ```

## Development

Start the Vite development server:

```powershell
npm run dev
```

Vite prints the local URL in the terminal (normally `http://localhost:5173`).

## Available Scripts

- `npm run dev` — Start the development server with HMR.
- `npm run lint` — Run ESLint across the client codebase.
- `npm run build` — Build the production bundle into `dist/`.
- `npm run preview` — Preview the production build locally.

## Deployment Notes

- Set `VITE_API_URL` at build time to the deployed backend API URL (including `/api`); do not rely on the localhost fallback in production.
- Ensure the backend `CLIENT_ORIGIN` environment variable includes the deployed frontend origin.
