import { useState, useCallback, useRef } from 'react'

interface UseVoiceChatOptions {
  onTranscript?: (text: string) => void
  onError?: (error: string) => void
  authToken?: string
}

interface UseVoiceChatReturn {
  voiceModeEnabled: boolean
  isRecording: boolean
  isSpeaking: boolean
  isProcessing: boolean
  error: string | null
  toggleVoiceMode: () => void
  startRecording: () => Promise<void>
  stopRecording: () => void
  speakText: (text: string) => Promise<void>
  stopSpeaking: () => void
}

export function useVoiceChat({
  onTranscript,
  onError,
  authToken,
}: UseVoiceChatOptions = {}): UseVoiceChatReturn {
  const [voiceModeEnabled, setVoiceModeEnabled] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mimeTypeRef = useRef<string>('audio/webm')
  
  const toggleVoiceMode = useCallback(() => {
    // Check if voice mode can be enabled (requires secure context for microphone)
    const isSecureContext = window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost'
    
    if (!voiceModeEnabled && !isSecureContext) {
      setError('Voice mode requires HTTPS. Set up Tailscale or use localhost.')
      return
    }
    
    if (!voiceModeEnabled && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
      setError('Microphone not available. Voice mode requires HTTPS on mobile.')
      return
    }
    
    setVoiceModeEnabled(prev => !prev)
    setError(null)
  }, [voiceModeEnabled])
  
  const startRecording = useCallback(async () => {
    setError(null)
    audioChunksRef.current = []
    
    try {
      // Check if mediaDevices is available (requires HTTPS on mobile browsers)
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Voice recording requires HTTPS. Use Tailscale or access via https://.')
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      
      // Detect best supported audio format (iOS Safari uses mp4, others use webm)
      let mimeType = 'audio/webm;codecs=opus'
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/mp4'
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/wav'
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = '' // Let browser choose default
          }
        }
      }
      console.log('[VoiceChat] Using mimeType:', mimeType || 'browser default')
      mimeTypeRef.current = mimeType || 'audio/webm'
      
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }
      
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeTypeRef.current })
        setIsRecording(false)
        
        // Stop all tracks
        streamRef.current?.getTracks().forEach(track => track.stop())
        
        // Transcribe the audio
        if (audioBlob.size > 0) {
          await transcribeAudio(audioBlob)
        }
      }
      
      mediaRecorderRef.current = mediaRecorder
      mediaRecorder.start()
      setIsRecording(true)
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to access microphone'
      setError(errorMessage)
      setIsRecording(false)
      onError?.(errorMessage)
    }
  }, [onError])
  
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop()
    }
  }, [])
  
  const transcribeAudio = async (audioBlob: Blob) => {
    setIsProcessing(true)
    setError(null)
    
    try {
      // Convert blob to base64
      const arrayBuffer = await audioBlob.arrayBuffer()
      const base64Audio = btoa(
        new Uint8Array(arrayBuffer)
          .reduce((data, byte) => data + String.fromCharCode(byte), '')
      )
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }
      
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`
      }
      
      console.log('[VoiceChat] Transcribing audio, mimeType:', mimeTypeRef.current, 'size:', audioBlob.size)
      
      const response = await fetch('/api/stt/transcribe', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          audio: base64Audio,
          mimeType: mimeTypeRef.current,
        }),
      })
      
      if (!response.ok) {
        throw new Error('Transcription failed')
      }
      
      const data = await response.json()
      
      if (data.transcript) {
        onTranscript?.(data.transcript)
      }
    } catch (err: any) {
      const errorMessage = err.message || 'Transcription failed'
      setError(errorMessage)
      onError?.(errorMessage)
    } finally {
      setIsProcessing(false)
    }
  }
  
  const speakText = useCallback(async (text: string) => {
    setError(null)
    
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }
      
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`
      }
      
      const response = await fetch('/api/tts/convert', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text }),
      })
      
      if (!response.ok) {
        throw new Error('TTS failed')
      }
      
      const data = await response.json()
      
      if (data.audio) {
        // Create audio element and play
        const audioData = `data:${data.mimeType || 'audio/wav'};base64,${data.audio}`
        const audio = new Audio(audioData)
        audioRef.current = audio
        
        setIsSpeaking(true)
        
        audio.onended = () => {
          setIsSpeaking(false)
          audioRef.current = null
        }
        
        audio.onerror = () => {
          setIsSpeaking(false)
          audioRef.current = null
          setError('Audio playback failed')
        }
        
        await audio.play()
      }
    } catch (err: any) {
      const errorMessage = err.message || 'TTS failed'
      setError(errorMessage)
      onError?.(errorMessage)
      setIsSpeaking(false)
    }
  }, [authToken, onError])
  
  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    setIsSpeaking(false)
  }, [])
  
  return {
    voiceModeEnabled,
    isRecording,
    isSpeaking,
    isProcessing,
    error,
    toggleVoiceMode,
    startRecording,
    stopRecording,
    speakText,
    stopSpeaking,
  }
}
