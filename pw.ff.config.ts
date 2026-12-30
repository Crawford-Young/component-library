import { devices, type PlaywrightTestConfig } from '@playwright/test'
import base from './playwright.config'
const c: PlaywrightTestConfig = { ...base, retries: 0, reporter: [['list'], ['json', { outputFile: 'ff.json' }]], projects: [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }] }
export default c
