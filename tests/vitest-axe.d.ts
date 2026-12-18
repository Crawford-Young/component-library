// jest-axe's own typings augment jest/@jest/expect, which Vitest 5's `Assertion` no longer extends.
import 'vitest'

declare module 'vitest' {
  // Declaration merging requires the same type parameter defaults as vitest's own `Assertion<T = any>`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  interface Assertion<T = any> {
    toHaveNoViolations(): T
  }
  interface AsymmetricMatchersContaining {
    toHaveNoViolations(): void
  }
}
