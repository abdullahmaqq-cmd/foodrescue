# Project Rules: Basic Web Engineering Level

Follow the exact coding style, stack, and simplicity level taught in our Web Engineering course (PERN stack with JavaScript + ES Modules). Do NOT over-engineer, introduce TypeScript, or add advanced abstractions/patterns not listed below.

## 1. General Coding Style
- Use **plain JavaScript (ES Modules: `import`/`export`, `"type": "module"`)**—never convert files to TypeScript.
- Write straightforward, readable, beginner-friendly logic. Keep code minimal and easy to explain.
- Make only the changes needed for the user's request. Do not refactor untouched files, rename existing functions, or install unrequested packages.
- Add concise comments only where helpful for understanding the flow.

## 2. Backend Rules (Node.js + Express + PostgreSQL + TypeORM)
Match the structure and packages from Lecture 4 & Lecture 9:
- **Stack:** `express`, `typeorm`, `pg`, `reflect-metadata`, `dotenv`, `cors`, `bcrypt`, `jsonwebtoken`, `nodemon` (dev).
- **Folder Structure (`backend/src/`):**
  - `config/data-source.js` — TypeORM `DataSource` using `process.env` (`DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`).
  - `entities/*.js` — Define tables using **`EntitySchema`** from `"typeorm"` (do NOT use TypeScript `@Entity()` decorators).
  - `migrations/*.js` — Manual or generated migrations using `up(queryRunner)` and `down(queryRunner)` with `queryRunner.query(...)` when `synchronize: false`.
  - `seeds/seed.js` — Simple seeding script calling `AppDataSource.initialize()` and inserting records with repositories.
  - `middleware/*.js` — Keep middleware simple and focused (`loggerMiddleware.js`, `validateRegister.js`, `validateLogin.js`, `authMiddleware.js`, `roleMiddleware.js`, `errorMiddleware.js`).
  - `routes/*.js` — Express routers (e.g., `express.Router()`) using `AppDataSource.getRepository("EntityName")`.
  - `index.js` (or `app.js`) — Express app setup, `app.use(cors())`, `app.use(express.json())`, route mounting, and `AppDataSource.initialize().then(...)`.
- **Database Operations:** Use basic TypeORM repository methods (`create`, `save`, `find`, `findOneBy`, `update`, `delete`).
- **Auth & Security:**
  - Hash passwords with `bcrypt.hash(password, 10)` and verify with `bcrypt.compare`.
  - Use JWT Bearer tokens (`Authorization: Bearer <token>`) verified with `jwt.verify(token, process.env.JWT_SECRET)`.
  - Use `JWT_REFRESH_SECRET` for refresh tokens stored on the `User` entity (`refreshToken`).
  - Keep role checks simple via `roleMiddleware("admin", "teacher")`.
- **Avoid:** Do NOT introduce NestJS, Prisma, Zod/Joi, Docker, dependency injection containers, or heavy multi-layer enterprise boilerplate unless explicitly asked.

## 3. Frontend Rules (React + Vite)
Match the concepts and patterns from Lectures 6, 7, 8, and 9:
- **Setup:** Vite + React using `.jsx` files and **functional components** (use class components *only* for `ErrorBoundary`).
- **Folder Structure (`frontend/src/`):**
  - `pages/` — Route-level views (`Home.jsx`, `About.jsx`, `Products.jsx`, `Dashboard.jsx`, etc.).
  - `components/` — Reusable UI pieces (`Layout.jsx`, `PrivateRoute.jsx`, tables, cards, forms).
  - `context/` — Context API (`createContext`, provider component, custom hook like `useTheme`) when sharing simple global state.
  - `store/` — Redux Toolkit (`index.js` with `configureStore`, `*Slice.js` with `createSlice` and `createAsyncThunk` + `axios` when Redux is requested).
- **Hooks:** Stick to standard hooks covered in class: `useState`, `useEffect`, `useContext`, `useMemo`, `useCallback`, `useRef`.
- **Routing (`react-router-dom`):** Use `BrowserRouter`, `Routes`, `Route`, nested `<Layout />` with `<Outlet />` and `<NavLink>`, dynamic params (`:id`), `<PrivateRoute>` wrapper returning `<Navigate to="..." />`, and `React.lazy` + `<Suspense fallback={...}>` for lazy-loaded pages.
- **API Calls:** Use simple `fetch()` or `axios` inside `useEffect` / event handlers / `createAsyncThunk` against `http://localhost:3000/...`.
- **Styling:** Keep CSS simple (basic inline styles, `App.css`, or `index.css`). Do NOT install Tailwind, MUI, Shadcn, or other UI libraries unless requested.
- **Fault Tolerance:** Wrap risky UI widgets in a class-based `ErrorBoundary` component when requested.

## 4. Verification
- After making backend or frontend edits, check for syntax/import errors and confirm the code aligns with the simple patterns above.
- Keep responses concise: briefly list the files changed and how to test them (e.g., Postman endpoint + JSON body, or browser route).