// Server-only entry: node:crypto + fetch, no React and no component code (the widget's wire
// types are imported type-only). Import from '@crawfordyoung/ui/feedback-server' in a route.
export { FeedbackError, feedbackErrorResponse } from './errors'
export {
  feedbackConfigFromEnv,
  isAdminEmail,
  parseAdminEmails,
  type FeedbackEnvConfig,
} from './env'
export {
  createFeedbackHandler,
  type FeedbackAdapter,
  type FeedbackHandler,
  type FeedbackHandlerConfig,
  type FeedbackHandlerConfigSource,
  type FeedbackHandlerOptions,
  type FeedbackIssue,
} from './handler'
export { normalizePrivateKey } from './private-key'
export { parseFeedbackReport } from './validate'
export type {
  FeedbackConsoleEntry,
  FeedbackContext,
  FeedbackNetworkEntry,
  FeedbackReport,
  FeedbackViewport,
} from '../components/ui/feedback-widget/types'
