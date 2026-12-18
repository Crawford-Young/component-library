// jest-axe's own typings augment jest/@jest/expect, which Vitest 5's `Assertion` no longer extends.
import 'vitest'

declare module 'vitest' {
  // Declaration merging requires vitest 5's exact type parameters (names included), so T stays unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface Assertion<R extends void | Promise<void> = void, T = unknown> {
    toHaveNoViolations(): R
  }
  interface AsymmetricMatchersContaining {
    toHaveNoViolations(): void
  }
}
