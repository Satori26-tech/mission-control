# Voice Integration Research

## Overview

Clawdbot Gateway already has comprehensive TTS (Text-to-Speech) support with multiple providers. Mission Control needs to integrate with this existing system rather than implementing TTS directly.

## Clawdbot TTS Support

### Supported Providers
1. **ElevenLabs** - Premium quality, voice cloning, multilingual
2. **OpenAI** - High quality, simple API
3. **Edge TTS** - Free, no API key required (default fallback)

### Configuration Location
- Main config: `~/.clawdbot/clawdbot.json` under `messages.tts`
- User prefs: `~/.clawdbot/settings/tts.json`

### Key Settings
```json5
{
  "messages": {
    "tts": {
      "auto": "always",        // off, always, inbound, tagged
      "provider": "elevenlabs", // elevenlabs, openai, edge
      "maxTextLength": 4000,
      "elevenlabs": {
        "apiKey": "...",
        "voiceId": "...",
        "voiceSettings": {
          "stability": 0.5,
          "similarityBoost": 0.75,
          "speed": 1.0
        }
      }
    }
  }
}
```

### How TTS Works
1. When enabled, Clawdbot auto-converts outgoing text to audio
2. Long replies can be auto-summarized before TTS
3. Agent can use `tts` tool to generate audio with `MEDIA:` response
4. Model can emit `[[tts:...]]` directives to override voice per-reply

## Mission Control Integration Plan

### Already Implemented (Phase 4)
- ✅ AudioPlayer component for playing audio files
- ✅ MEDIA: line parsing in chat messages
- ✅ Audio playback UI with play/pause/seek

### Remaining Work

#### Voice Settings Page
Create a settings page to configure TTS preferences:
- Enable/disable TTS
- Select provider (ElevenLabs/OpenAI/Edge)
- Select voice (from available voices)
- Adjust voice settings (speed, stability, etc.)

Note: Settings should be saved to Clawdbot config via Gateway API, not locally.

#### Speech-to-Text (STT)
For voice input, we need browser-based STT:
- Web Speech API (built-in, limited browser support)
- OpenAI Whisper API (requires API key)
- AssemblyAI, Deepgram, etc.

Recommended: Use Web Speech API first as it's free and works in Chrome.

### Gateway API for TTS

The Gateway exposes these TTS methods:
- `tts.status` - Get current TTS config
- `tts.enable` - Enable TTS
- `tts.disable` - Disable TTS
- `tts.setProvider` - Change provider
- `tts.providers` - List available providers
- `tts.convert` - Convert text to speech

### Slash Commands
Users can also control TTS via commands:
- `/tts off|always|inbound|tagged`
- `/tts provider openai|elevenlabs|edge`
- `/tts status`
- `/tts audio <text>` - One-off audio generation

## Implementation Recommendations

1. **Voice Settings Page**: Use Gateway RPC to read/write TTS config
2. **Voice Input**: Start with Web Speech API, fallback text input
3. **Voice Personalities**: Store custom voice presets in Mission Control DB
4. **Auto-play**: Add user preference for auto-playing agent responses

## ElevenLabs Specific

### Voice Selection
- ElevenLabs has pre-made voices and custom clones
- Voice ID is required for API calls
- Voice settings control quality/style

### API Endpoints (for reference)
- GET /voices - List available voices
- GET /voices/{voice_id} - Get voice details
- POST /text-to-speech/{voice_id} - Generate audio

### Key Voice Settings
- `stability` (0-1): Higher = more consistent, lower = more expressive
- `similarityBoost` (0-1): How closely to match voice sample
- `style` (0-1): Amount of style exaggeration
- `speed` (0.5-2.0): Speech speed multiplier
