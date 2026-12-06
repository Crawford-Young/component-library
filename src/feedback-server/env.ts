import { FeedbackError } from './errors'

const HTTP_INTERNAL_ERROR = 500

/** The env contract, as read by `feedbackConfigFromEnv`. */
export interface FeedbackEnvConfig {
  /** `FEEDBACK_GITHUB_APP_ID`: the App ID (or client ID). */
  readonly appId: string
  /** `FEEDBACK_GITHUB_APP_PRIVATE_KEY`: raw PEM, PEM with literal `\n`, or base64 of the PEM. */
  readonly privateKey: string
  /** `FEEDBACK_GITHUB_INSTALLATION_ID`: the App's installation on the feedback repo. */
  readonly installationId: string
  /** `FEEDBACK_REPO`: `owner/name` of the (private) repo issues are filed in. */
  readonly repo: string
  /** `FEEDBACK_ADMIN_EMAILS`: comma-separated; trimmed, lower-cased, empty entries dropped. */
  readonly adminEmails: readonly string[]
}

type Env = Readonly<Record<string, string | undefined>>

/** Normalizes an admin list: trims, lower-cases and drops empty entries. */
export function parseAdminEmails(value: string | readonly string[] | undefined): string[] {
  const entries = typeof value === 'string' ? value.split(',') : (value ?? [])
  return entries.map((entry) => entry.trim().toLowerCase()).filter(Boolean)
}

/**
 * Whether `email` is in `admins` (a list or a comma-separated string, e.g.
 * `FEEDBACK_ADMIN_EMAILS`), compared trimmed and case-insensitively. A missing or blank email is
 * never an admin.
 */
export function isAdminEmail(
  email: string | null | undefined,
  admins: string | readonly string[] | undefined,
): boolean {
  const candidate = email?.trim().toLowerCase()
  return candidate ? parseAdminEmails(admins).includes(candidate) : false
}

/**
 * Reads the feedback env contract. Throws one 500 `config_error` naming every missing or blank
 * variable (never their values). Call it inside the `createFeedbackHandler` `config` thunk so a build
 * without the env still succeeds. Pass `process.env` (taken as an argument so the published
 * types don't depend on `@types/node`).
 */
export function feedbackConfigFromEnv(env: Env): FeedbackEnvConfig {
  const read = (name: string): string => env[name]?.trim() ?? ''
  const config: FeedbackEnvConfig = {
    appId: read('FEEDBACK_GITHUB_APP_ID'),
    privateKey: env.FEEDBACK_GITHUB_APP_PRIVATE_KEY ?? '',
    installationId: read('FEEDBACK_GITHUB_INSTALLATION_ID'),
    repo: read('FEEDBACK_REPO'),
    adminEmails: parseAdminEmails(env.FEEDBACK_ADMIN_EMAILS),
  }
  const missing = [
    ['FEEDBACK_GITHUB_APP_ID', config.appId],
    ['FEEDBACK_GITHUB_APP_PRIVATE_KEY', config.privateKey.trim()],
    ['FEEDBACK_GITHUB_INSTALLATION_ID', config.installationId],
    ['FEEDBACK_REPO', config.repo],
    ['FEEDBACK_ADMIN_EMAILS', config.adminEmails.join(',')],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name)
  if (missing.length > 0) {
    throw new FeedbackError(
      HTTP_INTERNAL_ERROR,
      'config_error',
      `Missing feedback env: ${missing.join(', ')}`,
    )
  }
  return config
}
