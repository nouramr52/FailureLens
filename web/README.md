# FailureLens web app (Person 1)

React + TypeScript + Vite frontend for FailureLens.

## Run

```powershell
npm install
```

```powershell
npm run dev:demo          # labelled DEMO DATA, no backend needed, login skipped
```

```powershell
npm run dev:integration   # live data from the FastAPI backend on 127.0.0.1:8000, login skipped
```

```powershell
npm test                  # 52 tests
```

```powershell
npm run build
```

The app runs on http://localhost:5173. Settings are in `.env.example`: `VITE_API_BASE_URL`, `VITE_DATA_MODE=live|demo` and `VITE_AUTH_MODE=required|disabled`.

## Where things are

- **Four analysis sections:** `src/features/analysis` (Overview, Code Changes), `src/features/dependencies`, `src/features/risk` (Model A card), `src/features/hypotheses`, `src/features/validation` (Experiments) and `src/features/release`.
- **API client:** `src/api/` is the only code that calls the backend.
- **Demo data:** `src/demo/demoData.ts` is the only file with example data. Everything in it is labelled DEMO DATA.
- **Sign in / sign up:** `src/pages/auth/`. These are frontend-only forms; the backend has no login endpoints yet.

## Documentation

- `docs/PERSON_1_IMPLEMENTATION_REPORT.pdf` — what Person 1 built, step by step.
- `docs/FRONTEND_BUILD_GUIDE.md` — the order the frontend was built in.
- `docs/FRONTEND_IMPLEMENTATION.md` — full reference.
