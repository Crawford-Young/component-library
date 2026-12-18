# Install dependencies
install:
    pnpm install

# Start Storybook development server
dev:
    pnpm storybook

# Run unit/integration tests with coverage
test:
    pnpm vitest run --coverage

# Run E2E tests against a pre-built Storybook (CI)
e2e:
    pnpm playwright test

# Serve the pre-built Storybook static output for E2E
serve-storybook:
    pnpm dlx serve storybook-static -p 6006

# Lint all code
lint:
    pnpm eslint . && pnpm prettier --check .

# Type check
typecheck:
    pnpm tsc --noEmit

# Full CI suite — must pass before work is complete
check: lint typecheck test e2e

# Build the library output
build:
    pnpm build

# Build a tiny Next consumer against dist/ and fail if it ships chart/panel code (#214);
# first, fail if dist/feedback-server imports anything but node:crypto
bundle-check:
    node scripts/check-server-entry.mjs
    node scripts/check-bundle.mjs

# Storybook build (CI)
storybook-build:
    pnpm build-storybook

# Create a new changeset
changeset:
    pnpm changeset

# Apply pending changesets (bump versions + update changelogs)
version:
    pnpm changeset version --allow-no-changes

# Publish to npm (normally handled by CI)
publish:
    pnpm changeset publish
