/** Short, synthesized interface cues. No file, network, autoplay or running-service claim. */
export class TurbineSound {
  private context: AudioContext | null = null;
  private voice: {
    sources: AudioScheduledSourceNode[];
    nodes: AudioNode[];
  } | null = null;

  constructor(
    private readonly createContext: () => AudioContext | null = () =>
      typeof window !== 'undefined' && window.AudioContext
        ? new window.AudioContext()
        : null
  ) {}

  /** Called only from the user's sound button, while browser activation is available. */
  async enable(): Promise<boolean> {
    let context: AudioContext | null = null;
    try {
      context = this.context ?? this.createContext();
      if (!context) return false;
      this.context = context;
      await context.resume();
      if (this.context !== context) return false;
      if (context.state === 'running') return true;
      this.disable();
      return false;
    } catch {
      if (this.context === context) this.disable();
      return false;
    }
  }

  play(kind: 'start' | 'stop'): boolean {
    const context = this.context;
    if (!context || context.state !== 'running') return false;
    try {
      this.silence();
      const voice = {
        sources: [] as AudioScheduledSourceNode[],
        nodes: [] as AudioNode[]
      };
      this.voice = voice;
      const now = context.currentTime;
      const duration = kind === 'start' ? 3 : 2.2;
      const envelope = context.createGain();
      voice.nodes.push(envelope);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.linearRampToValueAtTime(0.09, now + 0.18);
      if (kind === 'start')
        envelope.gain.setValueAtTime(0.09, now + duration - 0.55);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      envelope.connect(context.destination);

      const filter = context.createBiquadFilter();
      voice.nodes.push(filter);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.Q.value = 0.6;
      filter.connect(envelope);

      // A low rotor body and a rising/falling whine, with a little filtered air.
      for (const [wave, from, to, level] of [
        ['sine', 70, 240, 0.4],
        ['sawtooth', 160, 700, 0.2]
      ] as const) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        voice.sources.push(oscillator);
        voice.nodes.push(oscillator, gain);
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(kind === 'start' ? from : to, now);
        oscillator.frequency.exponentialRampToValueAtTime(
          kind === 'start' ? to : from,
          now + duration
        );
        gain.gain.value = level;
        oscillator.connect(gain);
        gain.connect(filter);
      }
      const air = context.createBufferSource();
      const airGain = context.createGain();
      voice.sources.push(air);
      voice.nodes.push(air, airGain);
      const buffer = context.createBuffer(
        1,
        Math.ceil(context.sampleRate * duration),
        context.sampleRate
      );
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < samples.length; index++)
        samples[index] = Math.random() * 2 - 1;
      air.buffer = buffer;
      airGain.gain.value = 0.12;
      air.connect(airGain);
      airGain.connect(filter);
      air.onended = () => {
        if (this.voice === voice) this.silence();
      };
      for (const source of voice.sources) {
        source.start(now);
        source.stop(now + duration);
      }
      return true;
    } catch {
      this.disable();
      return false;
    }
  }

  private silence(): void {
    const voice = this.voice;
    this.voice = null;
    if (!voice) return;
    for (const source of voice.sources) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        /* An already-ended source is harmless. */
      }
    }
    for (const node of voice.nodes) node.disconnect();
  }

  disable(): void {
    this.silence();
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed')
      void context.close().catch(() => undefined);
  }
}
