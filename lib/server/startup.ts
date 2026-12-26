import 'server-only'
import { getEnv } from './env'

/** Stops the server when its settings are missing or unsafe. */
export function checkSettingsOrStop() {
  try {
    getEnv()
  } catch (error) {
    console.error(`The website cannot start: ${(error as Error).message}`)
    process.exit(1)
  }
}
