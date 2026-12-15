// Helper de tests con MongoDB real. En CI (CI=true) la falta de base falla; en local se saltea.
import mongoose from 'mongoose'

export const TEST_URI =
  process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/linkincode-gastro-test'

export async function dbAvailable() {
  try {
    await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2000 })
    return true
  } catch {
    return false
  }
}

export const skipWithoutDb = async () => !(await dbAvailable()) && !process.env.CI
