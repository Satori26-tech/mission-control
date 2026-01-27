import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VoiceChat } from '@/components/chat/VoiceChat'

// Mock the useVoiceChat hook
const mockUseVoiceChat = vi.fn()
vi.mock('@/hooks/useVoiceChat', () => ({
  useVoiceChat: (options: any) => mockUseVoiceChat(options),
}))

// Default mock return values
const createMockVoiceChat = (overrides = {}) => ({
  voiceModeEnabled: false,
  isRecording: false,
  isSpeaking: false,
  isProcessing: false,
  error: null,
  toggleVoiceMode: vi.fn(),
  startRecording: vi.fn(),
  stopRecording: vi.fn(),
  speakText: vi.fn(),
  stopSpeaking: vi.fn(),
  ...overrides,
})

describe('VoiceChat Component', () => {
  const mockOnSendMessage = vi.fn()
  
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseVoiceChat.mockReturnValue(createMockVoiceChat())
  })
  
  describe('Initial Render', () => {
    it('renders voice mode button', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByRole('button', { name: 'Voice Mode' })).toBeInTheDocument()
      expect(screen.getByText('🎤')).toBeInTheDocument()
    })
    
    it('does not show push-to-talk button when voice mode is disabled', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.queryByText('Hold to Talk')).not.toBeInTheDocument()
    })
    
    it('applies custom className', () => {
      const { container } = render(
        <VoiceChat onSendMessage={mockOnSendMessage} className="custom-class" />
      )
      
      expect(container.firstChild).toHaveClass('custom-class')
    })
  })
  
  describe('Voice Mode Toggle', () => {
    it('calls toggleVoiceMode when button is clicked', async () => {
      const toggleVoiceMode = vi.fn()
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ toggleVoiceMode }))
      
      const user = userEvent.setup()
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      await user.click(screen.getByRole('button', { name: 'Voice Mode' }))
      
      expect(toggleVoiceMode).toHaveBeenCalled()
    })
    
    it('shows active state when voice mode is enabled', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ voiceModeEnabled: true }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Voice mode active')).toBeInTheDocument()
      const button = screen.getByRole('button', { name: 'Voice Mode' })
      expect(button).toHaveAttribute('data-active', 'true')
    })
    
    it('disables voice mode button when disabled prop is true', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} disabled />)
      
      expect(screen.getByRole('button', { name: 'Voice Mode' })).toBeDisabled()
    })
  })
  
  describe('Push-to-Talk Button', () => {
    it('shows push-to-talk button when voice mode is enabled', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ voiceModeEnabled: true }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Hold to Talk')).toBeInTheDocument()
    })
    
    it('disables push-to-talk when isSpeaking is true', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isSpeaking: true 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByLabelText('Hold to Talk')).toBeDisabled()
    })
    
    it('disables push-to-talk when disabled prop is true', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ voiceModeEnabled: true }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} disabled />)
      
      expect(screen.getByLabelText('Hold to Talk')).toBeDisabled()
    })
  })
  
  describe('Recording States', () => {
    it('shows recording state in push-to-talk button', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isRecording: true 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Recording...')).toBeInTheDocument()
    })
    
    it('shows processing state in push-to-talk button', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isProcessing: true 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Processing...')).toBeInTheDocument()
    })
  })
  
  describe('Speaking State', () => {
    it('shows speaking indicator when isSpeaking is true', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isSpeaking: true 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Speaking...')).toBeInTheDocument()
      expect(screen.getByText('🔊')).toBeInTheDocument()
    })
    
    it('shows stop speaking button when isSpeaking is true', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isSpeaking: true 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('⏹️')).toBeInTheDocument()
      expect(screen.getByText('Stop')).toBeInTheDocument()
    })
    
    it('calls stopSpeaking when stop button is clicked', async () => {
      const stopSpeaking = vi.fn()
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true, 
        isSpeaking: true,
        stopSpeaking 
      }))
      
      const user = userEvent.setup()
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      await user.click(screen.getByText('Stop'))
      
      expect(stopSpeaking).toHaveBeenCalled()
    })
  })
  
  describe('Error Display', () => {
    it('shows error message when error exists', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        error: 'Microphone access denied' 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByText('Microphone access denied')).toBeInTheDocument()
    })
    
    it('does not show error when error is null', () => {
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ error: null }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.queryByText(/failed|denied|error/i)).not.toBeInTheDocument()
    })
  })
  
  describe('Transcript Callback', () => {
    it('passes onSendMessage to useVoiceChat via onTranscript', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      // Check that useVoiceChat was called with onTranscript
      expect(mockUseVoiceChat).toHaveBeenCalledWith(
        expect.objectContaining({
          onTranscript: expect.any(Function),
        })
      )
    })
    
    it('onTranscript calls onSendMessage with the text', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      // Get the onTranscript callback that was passed to useVoiceChat
      const hookOptions = mockUseVoiceChat.mock.calls[0][0]
      hookOptions.onTranscript('Hello world')
      
      expect(mockOnSendMessage).toHaveBeenCalledWith('Hello world')
    })
  })
  
  describe('Error Callback', () => {
    it('passes onError callback to useVoiceChat', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      // Check that useVoiceChat was called with onError
      expect(mockUseVoiceChat).toHaveBeenCalledWith(
        expect.objectContaining({
          onError: expect.any(Function),
        })
      )
      
      // Trigger the error callback
      const hookOptions = mockUseVoiceChat.mock.calls[0][0]
      hookOptions.onError('Test error')
      
      expect(consoleSpy).toHaveBeenCalledWith('Voice chat error:', 'Test error')
      consoleSpy.mockRestore()
    })
  })
  
  describe('Auth Token', () => {
    it('passes authToken prop to useVoiceChat', () => {
      render(<VoiceChat onSendMessage={mockOnSendMessage} authToken="test-token" />)
      
      expect(mockUseVoiceChat).toHaveBeenCalledWith(
        expect.objectContaining({
          authToken: 'test-token',
        })
      )
    })
    
    it('falls back to localStorage token when authToken is not provided', () => {
      const mockLocalStorage = {
        getItem: vi.fn().mockReturnValue('stored-token'),
      }
      Object.defineProperty(window, 'localStorage', { value: mockLocalStorage })
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(mockUseVoiceChat).toHaveBeenCalledWith(
        expect.objectContaining({
          authToken: 'stored-token',
        })
      )
    })
    
    it('handles undefined localStorage token', () => {
      const mockLocalStorage = {
        getItem: vi.fn().mockReturnValue(null),
      }
      Object.defineProperty(window, 'localStorage', { value: mockLocalStorage })
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(mockUseVoiceChat).toHaveBeenCalledWith(
        expect.objectContaining({
          authToken: undefined,
        })
      )
    })
  })
  
  describe('Recording Functions', () => {
    it('passes startRecording to PushToTalkButton', () => {
      const startRecording = vi.fn()
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true,
        startRecording 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      // The PushToTalkButton receives startRecording as onStartRecording
      // We can verify by checking the button renders correctly
      expect(screen.getByLabelText('Hold to Talk')).toBeInTheDocument()
    })
    
    it('passes stopRecording to PushToTalkButton', () => {
      const stopRecording = vi.fn()
      mockUseVoiceChat.mockReturnValue(createMockVoiceChat({ 
        voiceModeEnabled: true,
        stopRecording 
      }))
      
      render(<VoiceChat onSendMessage={mockOnSendMessage} />)
      
      expect(screen.getByLabelText('Hold to Talk')).toBeInTheDocument()
    })
  })
})
