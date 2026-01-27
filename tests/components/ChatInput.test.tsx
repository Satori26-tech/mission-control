import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChatInput } from '@/components/chat/ChatInput'

describe('ChatInput', () => {
  const mockOnSend = vi.fn()

  beforeEach(() => {
    mockOnSend.mockClear()
  })

  it('renders input and send button', () => {
    render(<ChatInput onSend={mockOnSend} />)
    
    expect(screen.getByPlaceholderText(/type a message/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /send/i })).toBeInTheDocument()
  })

  it('calls onSend when form is submitted via Enter key', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    await user.type(input, 'Hello world')
    await user.keyboard('{Enter}')
    
    expect(mockOnSend).toHaveBeenCalledWith('Hello world')
    expect(mockOnSend).toHaveBeenCalledTimes(1)
  })

  it('calls onSend when send button is CLICKED', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    await user.type(input, 'Test message')
    
    const sendButton = screen.getByRole('button', { name: /send/i })
    await user.click(sendButton)
    
    expect(mockOnSend).toHaveBeenCalledWith('Test message')
    expect(mockOnSend).toHaveBeenCalledTimes(1)
  })

  it('clears input after sending', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i) as HTMLTextAreaElement
    await user.type(input, 'Hello')
    await user.keyboard('{Enter}')
    
    expect(input.value).toBe('')
  })

  it('does not send empty messages', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const sendButton = screen.getByRole('button', { name: /send/i })
    await user.click(sendButton)
    
    expect(mockOnSend).not.toHaveBeenCalled()
  })

  it('does not send whitespace-only messages', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    await user.type(input, '   ')
    await user.keyboard('{Enter}')
    
    expect(mockOnSend).not.toHaveBeenCalled()
  })

  it('trims whitespace from messages', async () => {
    const user = userEvent.setup()
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    await user.type(input, '  hello world  ')
    await user.keyboard('{Enter}')
    
    expect(mockOnSend).toHaveBeenCalledWith('hello world')
  })

  it('disables input when disabled prop is true', () => {
    render(<ChatInput onSend={mockOnSend} disabled={true} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    expect(input).toBeDisabled()
  })

  // This is the critical iOS Safari test
  it('calls onSend via touchEnd event (iOS Safari fallback)', () => {
    render(<ChatInput onSend={mockOnSend} />)
    
    const input = screen.getByPlaceholderText(/type a message/i)
    fireEvent.change(input, { target: { value: 'Touch test' } })
    
    const sendButton = screen.getByRole('button', { name: /send/i })
    fireEvent.touchEnd(sendButton)
    
    expect(mockOnSend).toHaveBeenCalledWith('Touch test')
    expect(mockOnSend).toHaveBeenCalledTimes(1)
  })
})
