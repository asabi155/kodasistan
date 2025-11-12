import { exec } from 'child_process'
import { promisify } from 'util'
import { CommandResult } from './types'

const execAsync = promisify(exec)

/**
 * Terminal komutu çalıştır
 */
export async function executeBash(
  command: string,
  cwd?: string
): Promise<CommandResult> {
  const startTime = Date.now()
  
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: cwd || process.cwd(),
      timeout: 30000, // 30 saniye timeout
      maxBuffer: 1024 * 1024 * 10 // 10MB buffer
    })
    
    const duration = Date.now() - startTime
    
    return {
      stdout: stdout || '',
      stderr: stderr || '',
      exitCode: 0,
      duration
    }
  } catch (error: any) {
    const duration = Date.now() - startTime
    
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || error.message,
      exitCode: error.code || 1,
      duration
    }
  }
}

/**
 * Birden fazla komutu sırayla çalıştır
 */
export async function executeMultiple(
  commands: string[],
  cwd?: string
): Promise<CommandResult[]> {
  const results: CommandResult[] = []
  
  for (const command of commands) {
    const result = await executeBash(command, cwd)
    results.push(result)
    
    // Hata varsa dur
    if (result.exitCode !== 0) {
      break
    }
  }
  
  return results
}

/**
 * Komut çalışıyor mu kontrol et
 */
export async function isCommandAvailable(command: string): Promise<boolean> {
  try {
    const checkCmd = process.platform === 'win32' 
      ? `where ${command}` 
      : `which ${command}`
    
    const result = await executeBash(checkCmd)
    return result.exitCode === 0
  } catch {
    return false
  }
}
