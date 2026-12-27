/** 游戏声音系统入口。章与模板只从这里引用。 */
export { GameAudio, type GameAudioHost, type GameAudioOptions, type HeldCue, type Walker } from './GameAudio';
export * from './cueTypes';
export { AUDIO_STORAGE_KEY, defaultState, loadState, saveState, sanitizeState, channelGain, duckFactors, type AudioState, type DuckMode } from './audioState';
export { MUSIC_TRACKS, type MusicMood, type MusicTrack } from './music';
export { parseReadingAudioMessage, bindReadingAudioMessages, type NarrationControl } from './narrationBridge';
export { attachAudioQaHook, type AudioLogEntry } from './qaLog';
export { StrideAccumulator } from './stride';
export { VoicePool, RateGate } from './voicePool';
export { playCue, CUE_LIBRARY } from './cueLibrary';
export { createMasterChain, PEAK_CEILING } from './masterChain';
export { AmbienceMixer } from './ambience';
export { CUE_TRIMS } from './cueTrims';
