import { useSettings } from './useSettings';

let audioContext: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext;
  if (!AudioCtx) return null;
  if (!audioContext) {
    audioContext = new AudioCtx();
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume();
  }
  return audioContext;
};

interface ToneOptions {
  freqStart: number;
  freqEnd?: number;
  startOffset: number;
  duration: number;
  peakGain: number;
  type?: OscillatorType;
  filterFreq?: number;
}

const scheduleTone = (ctx: AudioContext, opts: ToneOptions) => {
  const now = ctx.currentTime + opts.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, now + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(opts.peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
};

const withSound = (enabled: boolean, play: (ctx: AudioContext) => void) => {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (ctx) play(ctx);
};

export function useFeedbackSounds() {
  const { settings } = useSettings();

  const isEnabled = () => settings.value.sound_feedback_enabled !== 'false';

  const playChecklistTick = () =>
    withSound(isEnabled(), (ctx) =>
      scheduleTone(ctx, {
        freqStart: 620,
        freqEnd: 880,
        startOffset: 0,
        duration: 0.085,
        peakGain: 0.055,
        type: 'triangle',
        filterFreq: 2200,
      })
    );

  const playTodoComplete = (force = false) =>
    withSound(force || isEnabled(), (ctx) => {
      // Warm, soft ascending fifth (C5 -> G5) with gentle harmonic shimmer
      scheduleTone(ctx, { freqStart: 523.25, startOffset: 0, duration: 0.24, peakGain: 0.075 });
      scheduleTone(ctx, { freqStart: 783.99, startOffset: 0.075, duration: 0.36, peakGain: 0.085 });
      scheduleTone(ctx, { freqStart: 1046.5, startOffset: 0.075, duration: 0.28, peakGain: 0.028 });
    });

  const playTimerStart = () =>
    withSound(isEnabled(), (ctx) =>
      scheduleTone(ctx, {
        freqStart: 420,
        freqEnd: 523.25,
        startOffset: 0,
        duration: 0.12,
        peakGain: 0.05,
      })
    );

  const playPomodoroChime = () =>
    withSound(isEnabled(), (ctx) => {
      // Gentle two-note bell (E5 -> B5)
      scheduleTone(ctx, { freqStart: 659.25, startOffset: 0, duration: 0.28, peakGain: 0.065, filterFreq: 2400 });
      scheduleTone(ctx, { freqStart: 987.77, startOffset: 0.14, duration: 0.42, peakGain: 0.06, filterFreq: 2600 });
    });

  const playBreakReminder = () =>
    withSound(isEnabled(), (ctx) => {
      // Soft warm chime (D5 -> A5)
      scheduleTone(ctx, { freqStart: 587.33, startOffset: 0, duration: 0.26, peakGain: 0.055, filterFreq: 2000 });
      scheduleTone(ctx, { freqStart: 880, startOffset: 0.12, duration: 0.36, peakGain: 0.05, filterFreq: 2200 });
    });

  return {
    playChecklistTick,
    playTodoComplete,
    playTimerStart,
    playPomodoroChime,
    playBreakReminder,
  };
}
