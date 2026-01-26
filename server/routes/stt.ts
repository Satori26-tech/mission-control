import { Router, Response } from 'express'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'
import { exec } from 'child_process'
import { promisify } from 'util'
import { writeFile, unlink } from 'fs/promises'
import { v4 as uuid } from 'uuid'
import path from 'path'
import os from 'os'

const execAsync = promisify(exec)
const router = Router()

router.use(authMiddleware)

const WHISPER_SCRIPT = process.env.WHISPER_SCRIPT || '/home/jared/tools/whisper/whisper-for-clawdbot.sh'
const WHISPER_MODEL = process.env.WHISPER_MODEL || 'medium'

// POST /api/stt/transcribe - Transcribe audio file
router.post('/transcribe', async (req: AuthRequest, res: Response) => {
  try {
    // Expect base64 audio data in body
    const { audio, mimeType } = req.body
    
    if (!audio) {
      return res.status(400).json({ error: 'No audio data provided' })
    }
    
    // Decode base64 and save to temp file
    const audioBuffer = Buffer.from(audio, 'base64')
    const tempFile = path.join(os.tmpdir(), `stt-${uuid()}.webm`)
    
    await writeFile(tempFile, audioBuffer)
    
    try {
      // Run whisper
      const { stdout, stderr } = await execAsync(`${WHISPER_SCRIPT} "${tempFile}"`, {
        timeout: 120000, // 2 minute timeout
        env: { ...process.env, CUDA_VISIBLE_DEVICES: '' }
      })
      
      // Clean up temp file
      await unlink(tempFile).catch(() => {})
      
      const transcript = stdout.trim()
      
      if (!transcript) {
        return res.status(400).json({ error: 'Could not transcribe audio' })
      }
      
      res.json({ transcript })
    } catch (execError: any) {
      // Clean up temp file on error
      await unlink(tempFile).catch(() => {})
      console.error('Whisper error:', execError)
      res.status(500).json({ error: 'Transcription failed', details: execError.message })
    }
  } catch (error: any) {
    console.error('STT error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /api/stt/status - Check if STT is available
router.get('/status', async (req: AuthRequest, res: Response) => {
  try {
    // Check if whisper script exists
    const { stdout } = await execAsync(`test -x "${WHISPER_SCRIPT}" && echo "ok"`)
    
    res.json({
      enabled: stdout.trim() === 'ok',
      model: WHISPER_MODEL,
      script: WHISPER_SCRIPT
    })
  } catch {
    res.json({
      enabled: false,
      error: 'Whisper not configured'
    })
  }
})

export default router
