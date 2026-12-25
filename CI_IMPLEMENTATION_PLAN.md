# CI/CD Implementation Plan: SoloOS

## 1. Task Understanding

**Objective**: Set up Continuous Integration (CI) and Continuous Deployment (CD) pipeline for the SoloOS project on GitHub Actions.

**Project Context**:
- **Framework**: Next.js 15 (App Router) + TypeScript
- **Styling**: Tailwind CSS v4
- **ORM**: Prisma v6 + PostgreSQL
- **Testing**: Vitest (2 tests passing)
- **Package Manager**: npm v11
- **Current State**: Single commit, clean working tree, code pushed to GitHub at `https://github.com/imbivek08/soloos`
- **No existing CI/CD**: No `.github/workflows` directory

**Success Criteria**:
- CI pipeline runs on every push and pull request
- Lint, type check, and tests pass
- Production build compiles successfully
- Artifacts (build outputs) are available for deployment
- Deployment to a hosting platform (Vercel recommended) can be triggered

---

## 2. Existing Architecture

### Stack Overview
| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15, React 19, Tailwind CSS v4 |
| **Backend/API** | Next.js API routes (App Router) |
| **Database** | PostgreSQL via Prisma ORM |
| **Testing** | Vitest |
| **Package Manager** | npm |
| **CI/CD Target** | GitHub Actions (to be set up) |

### Key Files/Modules
- `package.json` — scripts: `dev`, `build`, `start`, `lint`, `test`
- `next.config.ts` — minimal Next.js config
- `prisma/schema.prisma` — database model definitions
- `src/lib/` — including `capture.ts` (validation schema) and `capture.test.ts`
- `src/app/` — Next.js App Router pages and API routes
- `.gitignore` — ignores `node_modules/`

### Current Scripts (from package.json)
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run"
  }
}
```

### Conventions
- TypeScript enabled (tsconfig.json present)
- Vitest for unit tests
- Next.js linting integrated
- Environment variables via `.env` (DATABASE_URL, Better Auth secret)
- Prisma migrations managed separately

---

## 3. Proposed Solution

### CI Pipeline Scope
The CI pipeline will validate code changes on every push and pull request:

1. **Checkout code** from the repository
2. **Set up Node.js** (compatible with v20+ as per README)
3. **Install dependencies** with `npm ci` (clean, deterministic install)
4. **Run lint** (`next lint --max-warnings 0`)
5. **Run type check** (`npx tsc --noEmit`)
6. **Run tests** (`vitest run`)
7. **Build production** (`next build`)
8. **Upload build artifacts** for deployment

### CD Pipeline Scope
Optional deployment trigger:
- On pushes to `main` branch, trigger deployment to Vercel
- Or provide manual deployment workflow

### GitHub Actions Workflow Structure
- `.github/workflows/ci.yml` — primary CI pipeline
- `.github/workflows/deploy.yml` — optional CD pipeline

### Key Design Decisions
- Use `npm ci` for deterministic builds (lockfile exists: `package-lock.json`)
- Cache `node_modules` and `.npm` between runs for speed
- Set `NODE_VERSION` to 20 (as per README requirement: "Node.js 20+")
- Fail on lint warnings (`--max-warnings 0`)
- Type-check before build to catch type errors early

---

## 4. Files Likely to Change

| Path | Purpose |
|---|---|
| `.github/workflows/ci.yml` | Main CI workflow (new file) |
| `.github/workflows/deploy.yml` | Deployment workflow (optional new file) |
| `package.json` | May add `check` script for type checking (optional) |
| `tsconfig.json` | Already exists; may need `strict` settings review |

No existing application code needs modification—the pipeline operates at the infrastructure level.

---

## 5. Implementation Steps

### Step 1: Create `.github/workflows/ci.yml`
Create the primary CI pipeline that runs on every push and pull request.

```yaml
name: CI

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
      
      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run TypeScript type check
        run: npx tsc --noEmit
      
      - name: Run Lint
        run: npm run lint -- --max-warnings=0
      
      - name: Run Tests
        run: npm run test
      
      - name: Build Production
        run: npm run build
      
      - name: Upload Build Artifacts
        uses: actions/upload-artifact@v4
        with:
          name: nextjs-build
          path: .next/
```

### Step 2: (Optional) Create `.github/workflows/deploy.yml`
Deployment workflow that triggers on `main` branch pushes.

```yaml
name: Deploy

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
      
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
```

### Step 3: Add GitHub Secrets (if deploying to Vercel)
If using the deployment workflow, add these repository secrets:
- `VERCEL_TOKEN` — Vercel API token
- `VERCEL_ORG_ID` — Vercel organization ID
- `VERCEL_PROJECT_ID` — Vercel project ID

Alternatively, use Vercel CLI or connect the repo directly to Vercel for automatic deployments.

### Step 4: Verify Pipeline Locally (optional)
Run the same commands locally to ensure they match:
```bash
npm ci
npx tsc --noEmit
npm run lint -- --max-warnings=0
npm run test
npm run build
```

### Step 5: Test the Pipeline
Push a change to trigger the GitHub Actions workflow, or manually run the workflow from the Actions tab.

---

## 6. Testing Strategy

### CI-Validated Checks
| Check | Command | Purpose |
|---|---|---|
| **Unit Tests** | `npm run test` | Vitest unit tests (currently 2 tests in `capture.test.ts`) |
| **Type Safety** | `npx tsc --noEmit` | Catch TypeScript errors before deployment |
| **Linting** | `npm run lint -- --max-warnings=0` | Enforce code quality and style |
| **Build** | `npm run build` | Ensure production build compiles without errors |

### Test Coverage Considerations
- Current tests: 2 tests in `capture.test.ts` covering `captureSchema`
- Recommendation: Add more tests for:
  - API route handlers
  - Prisma database operations
  - Component rendering
  - Form validations
- Consider adding `vitest coverage` step to CI if coverage thresholds are desired

### Edge Cases in CI
- Ensure `npm ci` fails if `package-lock.json` is out of sync
- Type check should catch mismatches between schema and code
- Lint should handle Tailwind CSS v4 class name patterns
- Build should work with Next.js 15 and React 19

---

## 7. Risks and Assumptions

### Risks
| Risk | Impact | Mitigation |
|---|---|---|
| **Node.js version incompatibility** | Build may fail if v20 isn't available | Use `actions/setup-node` with version pinning; test locally first |
| **Tailwind CSS v4 breaking changes** | Lint or build may fail with new class patterns | Run build locally before committing; add `--debug` if needed |
| **Prisma schema drift** | `prisma generate` may fail if schema changed without migration | Add `prisma generate` step; ensure migrations are up to date |
| **Secrets management** | Vercel deployment fails without proper secrets | Document required secrets; use GitHub Actions secrets, not hardcoded values |
| **Test fragility** | Tests may flake or fail on CI due to environment | Keep tests simple; avoid time-dependent tests without mocking |

### Assumptions
- Node.js 20+ is available (as per README requirements)
- PostgreSQL is not required for CI (build doesn't need a running database)
- GitHub Actions runner has internet access for npm installs
- Project will be deployed to Vercel (most common Next.js hosting)
- No breaking changes to existing scripts or tooling

### Dependencies
- `actions/checkout@v4` — checkout repository
- `actions/setup-node@v4` — set up Node.js
- `actions/cache@v4` — cache node_modules for speed
- `actions/upload-artifact@v4` — upload build artifacts (optional)

---

## 8. Acceptance Criteria

### CI Pipeline
- [ ] Workflow triggers on `push` and `pull_request` events
- [ ] `npm ci` installs dependencies successfully
- [ ] `npx tsc --noEmit` passes without errors
- [ ] `npm run lint -- --max-warnings=0` passes
- [ ] `npm run test` passes (all tests green)
- [ ] `npm run build` completes successfully (production build)
- [ ] Build artifact (`/.next/`) is uploaded

### CD Pipeline (Optional)
- [ ] Workflow triggers on `push` to `main`
- [ ] Vercel deployment succeeds (if secrets configured)
- [ ] Deployed site is accessible after deployment

### Quality Gates
- No TypeScript errors allowed on main branch
- Lint warnings must be 0
- All existing tests must pass
- Production build must compile without errors

### Success Metrics
- CI pipeline completes in under 5 minutes (with caching)
- Zero failures on clean push to main
- Build artifacts available for manual deployment if needed

---