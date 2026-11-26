// 소리 — 계획서 5.6. 음악은 없고, 실내음과 확정 클릭 하나뿐이다.
// 둘 다 Web Audio로 직접 만든다. 음원 파일의 사용 조건을 따질 일이 없고, 내려받을 것도 없다.
// 브라우저의 자동 재생 제한 때문에 사용자가 누른 뒤에만 소리를 낸다(stage/useAudioSession.ts).
// 재생과 음량 측정(tools/levels.mjs)이 같은 그래프 코드를 쓴다.

export const ROOM_TONE_LEVEL = 0.035 // 평균 약 −43 dBFS, 최대 약 −31 dBFS(npm run levels). 들릴 듯 말 듯
const ROOM_TONE_CUTOFF = 420
const ROOM_TONE_SECONDS = 6
const ROOM_TONE_OVERLAP = 0.5
const ROOM_TONE_FADE_IN = 1.5
const ROOM_TONE_FADE_OUT = 0.4
const CLICK_LEVEL = 0.08
const CLICK_SECONDS = 0.09
const INPUT_EVENTS = ['pointerdown', 'pointerup', 'keydown'] as const

let context: AudioContext | null = null
let roomTone: { source: AudioBufferSourceNode; gain: GainNode } | null = null
let stopResumeOnInput: (() => void) | null = null

const ignore = () => {}

/**
 * 입력 밖에서 연 장치를 브라우저가 막아 두었다면(Safari 등) 사용자 입력이 올 때마다 깨워 본다.
 * 장치가 실제로 돌기 시작하면(statechange) 그만 듣는다. Chrome과 Firefox는 클릭 직후라면
 * 입력 밖에서도 열어 주므로 곧바로 running이 되어 바로 그친다.
 */
function resumeOnNextInput(audio: AudioContext) {
  if (stopResumeOnInput) return
  const resume = (event: Event) => {
    // 사용자 활성화가 생기는 입력만: 마우스는 누를 때, 터치와 펜은 뗄 때, Esc가 아닌 키
    if (event instanceof PointerEvent) {
      const activates = event.type === 'pointerdown' ? event.pointerType === 'mouse' : event.pointerType !== 'mouse'
      if (!activates) return
    }
    if (event instanceof KeyboardEvent && event.key === 'Escape') return
    if (audio.state === 'suspended' && document.visibilityState === 'visible') audio.resume().catch(ignore)
  }
  const onStateChange = () => {
    if (audio.state !== 'suspended') stop()
  }
  const stop = () => {
    for (const type of INPUT_EVENTS) document.removeEventListener(type, resume, true)
    audio.removeEventListener('statechange', onStateChange)
    stopResumeOnInput = null
  }
  for (const type of INPUT_EVENTS) document.addEventListener(type, resume, true)
  audio.addEventListener('statechange', onStateChange)
  stopResumeOnInput = stop
}

/** 사용자 입력 직후에 부른다(stage/useAudioSession.ts). */
export function unlockAudio(): void {
  context ??= new AudioContext()
  if (context.state !== 'suspended') return
  context.resume().catch(ignore)
  resumeOnNextInput(context)
}

/**
 * 6초 길이의 갈색 잡음. 끝의 0.5초를 처음 0.5초에 등전력으로 겹쳐
 * 반복할 때 이음매가 들리지 않게 한다.
 */
function makeRoomToneBuffer(audio: BaseAudioContext): AudioBuffer {
  const length = Math.floor(audio.sampleRate * ROOM_TONE_SECONDS)
  const overlap = Math.floor(audio.sampleRate * ROOM_TONE_OVERLAP)
  const raw = new Float32Array(length + overlap)
  let brown = 0
  for (let i = 0; i < raw.length; i++) {
    brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02
    raw[i] = brown * 3.5
  }
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  data.set(raw.subarray(0, length))
  for (let i = 0; i < overlap; i++) {
    const x = (i / overlap) * (Math.PI / 2)
    data[i] = raw[i] * Math.sin(x) + raw[length + i] * Math.cos(x)
  }
  return buffer
}

/** 실내음 그래프: 갈색 잡음 → 420Hz 저역 통과 → 1.5초에 걸쳐 들어오는 음량 */
export function buildRoomTone(audio: BaseAudioContext, when: number, destination: AudioNode = audio.destination) {
  const source = audio.createBufferSource()
  source.buffer = makeRoomToneBuffer(audio)
  source.loop = true
  const lowpass = audio.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = ROOM_TONE_CUTOFF
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0, when)
  gain.gain.linearRampToValueAtTime(ROOM_TONE_LEVEL, when + ROOM_TONE_FADE_IN)
  source.connect(lowpass).connect(gain).connect(destination)
  source.start(when)
  return { source, gain }
}

export function startRoomTone(): void {
  if (!context || roomTone) return
  roomTone = buildRoomTone(context, context.currentTime)
}

export function stopRoomTone(): void {
  if (!context || !roomTone) return
  const { source, gain } = roomTone
  roomTone = null
  const now = context.currentTime
  gain.gain.cancelScheduledValues(now)
  gain.gain.setValueAtTime(gain.gain.value, now)
  gain.gain.linearRampToValueAtTime(0, now + ROOM_TONE_FADE_OUT)
  source.stop(now + ROOM_TONE_FADE_OUT + 0.05)
}

/** 다른 탭으로 갈 때. 결정 화면에서도 같다 */
export function suspendAudio(): void {
  context?.suspend().catch(ignore)
}

export function resumeAudio(): void {
  context?.resume().catch(ignore)
}

/** 플레이어가 사라질 때 소리 장치까지 닫는다. 다시 열면 새로 만든다 */
export function disposeAudio(): void {
  stopResumeOnInput?.()
  roomTone?.source.stop()
  roomTone = null
  context?.close().catch(ignore)
  context = null
}

/** 확정 클릭(약 90ms): 삼각파 520 → 240Hz. 종이에 도장을 대는 정도의 작은 소리 */
export function scheduleClick(audio: BaseAudioContext, when: number, destination: AudioNode = audio.destination) {
  const oscillator = audio.createOscillator()
  oscillator.type = 'triangle'
  oscillator.frequency.setValueAtTime(520, when)
  oscillator.frequency.exponentialRampToValueAtTime(240, when + 0.06)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(CLICK_LEVEL, when + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + CLICK_SECONDS)
  oscillator.connect(gain).connect(destination)
  oscillator.start(when)
  oscillator.stop(when + CLICK_SECONDS + 0.01)
}

export function playConfirmClick(): void {
  if (!context) return
  scheduleClick(context, context.currentTime)
}
