# Minesweeper Monorepo Development Guidelines

Auto-generated from all feature plans. Last updated: 2025-10-15

## Project Overview
This is a monorepo for a Minesweeper game featuring:
- **Frontend:** SvelteKit, fully static site generation.
- **Backend:** Bun runtime with Express server.

## Active Technologies
- SvelteKit (frontend, static)
- Bun + Express (backend)
- Node.js (tooling)

## Project Structure
```
backend/    # Bun + Express API
frontend/   # SvelteKit static site
```

## Commands
- Frontend:  
    `cd frontend && npm run build && npm run preview`
- Backend:  
    `cd backend && bun run start`
- Monorepo:
    `bun run start` - Builds the frontend. and starts the backend server.

## Code Style
- Follow standard conventions for Svelte, JavaScript/TypeScript, and Bun/Express.
- Python: Follow standard conventions (if used for tooling/tests).