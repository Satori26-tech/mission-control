import { Router, Response } from 'express'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'
import { exec } from 'child_process'
import { promisify } from 'util'
import { writeFile, unlink } from 'fs/promises'
import { existsSync } from 'fs'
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
    const ext = mimeType?.includes('mp4') ? 'mp4' : mimeType?.includes('wav') ? 'wav' : 'webm'
    const tempFile = path.join(os.tmpdir(), `stt-${uuid()}.${ext}`)
    const wavFile = path.join(os.tmpdir(), `stt-${uuid()}.wav`)
    
    console.log(`[STT] Processing audio: ${audioBuffer.length} bytes, mimeType: ${mimeType}, file: ${tempFile}`)
    
    await writeFile(tempFile, audioBuffer)
    
    // Convert to WAV for better whisper compatibility (especially for webm from iOS Safari)
    try {
      await execAsync(`ffmpeg -i "${tempFile}" -ar 16000 -ac 1 "${wavFile}" -y 2>/dev/null`)
      console.log(`[STT] Converted to WAV: ${wavFile}`)
      await unlink(tempFile).catch(() => {})
    } catch (convErr) {
      console.log(`[STT] FFmpeg conversion failed, using original file`)
      // If conversion fails, continue with original file
    }
    
    try {
      // Use WAV file if conversion succeeded, otherwise original
      const audioFile = existsSync(wavFile) ? wavFile : tempFile
      
      // Run whisper
      console.log(`[STT] Running whisper script: ${WHISPER_SCRIPT} "${audioFile}"`)
      const { stdout, stderr } = await execAsync(`${WHISPER_SCRIPT} "${audioFile}"`, {
        timeout: 120000, // 2 minute timeout
      })
      
      console.log(`[STT] Whisper stdout: ${stdout.slice(0, 200)}`)
      if (stderr) console.log(`[STT] Whisper stderr: ${stderr.slice(0, 200)}`)
      
      // Clean up temp files
      await unlink(tempFile).catch(() => {})
      await unlink(wavFile).catch(() => {})
      
      const transcript = stdout.trim()
      
      if (!transcript) {
        console.log('[STT] Empty transcript returned')
        return res.status(400).json({ error: 'Could not transcribe audio' })
      }
      
      console.log(`[STT] Transcript: ${transcript.slice(0, 100)}...`)
      res.json({ transcript })
    } catch (execError: any) {
      // Clean up temp files on error
      await unlink(tempFile).catch(() => {})
      await unlink(wavFile).catch(() => {})
      console.error('[STT] Whisper error:', execError.message)
      if (execError.stderr) console.error('[STT] Whisper stderr:', execError.stderr)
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
