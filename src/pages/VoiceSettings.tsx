import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/authStore'

interface TTSStatus {
  enabled: boolean
  auto: string
  provider: string
  providers: string[]
}

export function VoiceSettings() {
  const { token } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<TTSStatus | null>(null)
  
  // Local settings state
  const [enabled, setEnabled] = useState(false)
  const [autoMode, setAutoMode] = useState('off')
  const [provider, setProvider] = useState('edge')
  const [voiceSpeed, setVoiceSpeed] = useState([1.0])
  const [autoPlay, setAutoPlay] = useState(true)
  
  // Fetch TTS status on load
  useEffect(() => {
    if (!token) return
    
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/tts/status', {
          headers: { 'Authorization': `Bearer ${token}` },
        })
        
        if (res.ok) {
          const data = await res.json()
          setStatus(data)
          setEnabled(data.enabled || data.auto !== 'off')
          setAutoMode(data.auto || 'off')
          setProvider(data.provider || 'edge')
        }
      } catch (error) {
        console.error('Failed to fetch TTS status:', error)
        toast.error('Failed to load voice settings')
      } finally {
        setLoading(false)
      }
    }
    
    fetchStatus()
  }, [token])
  
  const handleSave = async () => {
    if (!token) return
    setSaving(true)
    
    try {
      // Enable or disable TTS
      if (enabled && autoMode !== 'off') {
        await fetch('/api/tts/enable', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ auto: autoMode }),
        })
      } else {
        await fetch('/api/tts/disable', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
        })
      }
      
      // Set provider
      if (enabled) {
        await fetch('/api/tts/provider', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ provider }),
        })
      }
      
      // Save local preferences (auto-play) to localStorage
      localStorage.setItem('voice-settings', JSON.stringify({
        autoPlay,
        voiceSpeed: voiceSpeed[0],
      }))
      
      toast.success('Voice settings saved')
    } catch (error) {
      console.error('Failed to save settings:', error)
      toast.error('Failed to save voice settings')
    } finally {
      setSaving(false)
    }
  }
  
  // Load local preferences
  useEffect(() => {
    const saved = localStorage.getItem('voice-settings')
    if (saved) {
      try {
        const prefs = JSON.parse(saved)
        setAutoPlay(prefs.autoPlay ?? true)
        setVoiceSpeed([prefs.voiceSpeed ?? 1.0])
      } catch {}
    }
  }, [])
  
  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">Loading voice settings...</div>
      </div>
    )
  }
  
  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Voice Settings</h1>
        <p className="text-muted-foreground">
          Configure text-to-speech and voice input preferences
        </p>
      </div>
      
      <div className="grid gap-6 md:grid-cols-2">
        {/* TTS Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Text-to-Speech</CardTitle>
            <CardDescription>
              Configure how the agent speaks responses
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <Label htmlFor="tts-enabled">Enable TTS</Label>
              <Switch
                id="tts-enabled"
                checked={enabled}
                onCheckedChange={setEnabled}
              />
            </div>
            
            {enabled && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="auto-mode">Auto Mode</Label>
                  <Select value={autoMode} onValueChange={setAutoMode}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="off">Off</SelectItem>
                      <SelectItem value="always">Always</SelectItem>
                      <SelectItem value="inbound">Reply to voice</SelectItem>
                      <SelectItem value="tagged">Tagged only</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    When to automatically generate voice responses
                  </p>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="provider">Voice Provider</Label>
                  <Select value={provider} onValueChange={setProvider}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select provider" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="edge">Edge TTS (Free)</SelectItem>
                      <SelectItem value="openai">OpenAI</SelectItem>
                      <SelectItem value="elevenlabs">ElevenLabs</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </CardContent>
        </Card>
        
        {/* Playback Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Playback</CardTitle>
            <CardDescription>
              Control audio playback behavior
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto-play">Auto-play responses</Label>
              <Switch
                id="auto-play"
                checked={autoPlay}
                onCheckedChange={setAutoPlay}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Playback Speed: {voiceSpeed[0].toFixed(1)}x</Label>
              <Slider
                value={voiceSpeed}
                onValueChange={setVoiceSpeed}
                min={0.5}
                max={2.0}
                step={0.1}
              />
              <p className="text-xs text-muted-foreground">
                Adjust the speed of voice playback
              </p>
            </div>
          </CardContent>
        </Card>
        
        {/* Voice Input Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Voice Input</CardTitle>
            <CardDescription>
              Configure speech-to-text for voice input
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-sm text-muted-foreground">
              <p>Voice input uses your browser's built-in speech recognition (Web Speech API).</p>
              <p className="mt-2">Click the 🎤 microphone button in the chat to start speaking.</p>
            </div>
            
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm font-medium">Browser Support</p>
              <p className="text-xs text-muted-foreground mt-1">
                Works best in Chrome, Edge, and Safari. Firefox has limited support.
              </p>
            </div>
          </CardContent>
        </Card>
        
        {/* API Keys Info */}
        <Card>
          <CardHeader>
            <CardTitle>API Configuration</CardTitle>
            <CardDescription>
              API keys are configured in Clawdbot settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p>To use premium voice providers (OpenAI, ElevenLabs), configure API keys in your Clawdbot configuration:</p>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li><code className="text-xs">OPENAI_API_KEY</code></li>
                <li><code className="text-xs">ELEVENLABS_API_KEY</code></li>
              </ul>
            </div>
            
            <div className="text-sm">
              <p className="font-medium">Current Status:</p>
              {status ? (
                <ul className="mt-1 text-muted-foreground">
                  <li>Provider: {status.provider || 'Not set'}</li>
                  <li>Mode: {status.auto || 'Off'}</li>
                  <li>Available: {status.providers?.join(', ') || 'edge'}</li>
                </ul>
              ) : (
                <p className="text-muted-foreground">Unable to fetch status</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  )
}
