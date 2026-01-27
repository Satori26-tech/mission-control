import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useVoiceChat } from '@/hooks/useVoiceChat'

// Mock navigator.mediaDevices
const mockGetUserMedia = vi.fn()
const mockStream = {
  getTracks: () => [{ stop: vi.fn() }],
}

describe('useVoiceChat', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Setup mediaDevices mock
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: mockGetUserMedia,
      },
      writable: true,
      configurable: true,
    })
    
    // Mock window.isSecureContext
    Object.defineProperty(window, 'isSecureContext', {
      value: true,
      writable: true,
      configurable: true,
    })
    
    // Mock MediaRecorder as a proper class
    class MockMediaRecorder {
      state: MediaRecorder['state'] = 'inactive'
      ondataavailable: ((event: BlobEvent) => void) | null = null
      onstop: (() => void) | null = null
      
      static isTypeSupported(mimeType: string): boolean {
        return true
      }
      
      start() {
        this.state = 'recording'
      }
      
      stop() {
        this.state = 'inactive'
      }
    }
    
    global.MediaRecorder = MockMediaRecorder as any
    
    mockGetUserMedia.mockResolvedValue(mockStream)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('initial state', () => {
    it('starts with voice mode disabled', () => {
      const { result } = renderHook(() => useVoiceChat())
      
      expect(result.current.voiceModeEnabled).toBe(false)
      expect(result.current.isRecording).toBe(false)
      expect(result.current.isSpeaking).toBe(false)
      expect(result.current.isProcessing).toBe(false)
      expect(result.current.error).toBeNull()
    })
  })

  describe('toggleVoiceMode', () => {
    it('enables voice mode when mediaDevices is available', () => {
      const { result } = renderHook(() => useVoiceChat())
      
      act(() => {
        result.current.toggleVoiceMode()
      })
      
      expect(result.current.voiceModeEnabled).toBe(true)
      expect(result.current.error).toBeNull()
    })

    it('disables voice mode when toggled again', () => {
      const { result } = renderHook(() => useVoiceChat())
      
      act(() => {
        result.current.toggleVoiceMode()
      })
      expect(result.current.voiceModeEnabled).toBe(true)
      
      act(() => {
        result.current.toggleVoiceMode()
      })
      expect(result.current.voiceModeEnabled).toBe(false)
    })

    it('shows error when mediaDevices is not available (non-HTTPS)', () => {
      // Simulate non-secure context (HTTP on mobile)
      Object.defineProperty(window, 'isSecureContext', {
        value: false,
        writable: true,
        configurable: true,
      })
      Object.defineProperty(navigator, 'mediaDevices', {
        value: undefined,
        writable: true,
        configurable: true,
      })
      
      const { result } = renderHook(() => useVoiceChat())
      
      act(() => {
        result.current.toggleVoiceMode()
      })
      
      expect(result.current.voiceModeEnabled).toBe(false)
      expect(result.current.error).toContain('HTTPS')
    })
  })

  describe('startRecording', () => {
    it('requests microphone access and starts recording', async () => {
      const { result } = renderHook(() => useVoiceChat())
      
      await act(async () => {
        await result.current.startRecording()
      })
      
      expect(mockGetUserMedia).toHaveBeenCalledWith({ audio: true })
      expect(result.current.isRecording).toBe(true)
    })

    it('handles microphone access denied', async () => {
      const onError = vi.fn()
      mockGetUserMedia.mockRejectedValue(new Error('Permission denied'))
      
      const { result } = renderHook(() => useVoiceChat({ onError }))
      
      await act(async () => {
        await result.current.startRecording()
      })
      
      expect(result.current.isRecording).toBe(false)
      expect(result.current.error).toBe('Permission denied')
      expect(onError).toHaveBeenCalledWith('Permission denied')
    })

    it('shows error when mediaDevices unavailable', async () => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: undefined,
        writable: true,
        configurable: true,
      })
      
      const { result } = renderHook(() => useVoiceChat())
      
      await act(async () => {
        await result.current.startRecording()
      })
      
      expect(result.current.isRecording).toBe(false)
      expect(result.current.error).toContain('HTTPS')
    })
  })

  describe('stopRecording', () => {
    it('stops the media recorder', async () => {
      const mockStop = vi.fn()
      
      // Create a class that tracks stop() calls
      class MockMediaRecorderWithStop {
        state: MediaRecorder['state'] = 'inactive'
        ondataavailable: ((event: BlobEvent) => void) | null = null
        onstop: (() => void) | null = null
        
        static isTypeSupported(mimeType: string): boolean {
          return true
        }
        
        start() {
          this.state = 'recording'
        }
        
        stop() {
          this.state = 'inactive'
          mockStop()
        }
      }
      
      global.MediaRecorder = MockMediaRecorderWithStop as any
      
      const { result } = renderHook(() => useVoiceChat())
      
      await act(async () => {
        await result.current.startRecording()
      })
      
      act(() => {
        result.current.stopRecording()
      })
      
      expect(mockStop).toHaveBeenCalled()
    })
  })

  describe('stopSpeaking', () => {
    it('stops audio playback', () => {
      const { result } = renderHook(() => useVoiceChat())
      
      // Should not throw even when no audio is playing
      act(() => {
        result.current.stopSpeaking()
      })
      
      expect(result.current.isSpeaking).toBe(false)
    })
  })
})
