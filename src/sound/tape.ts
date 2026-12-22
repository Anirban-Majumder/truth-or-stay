type Options = {
  /** Seconds in which the end runs into the next beginning. 0 when the recording fades by itself. */
  overlap: number;
  /** Seconds of quiet before it begins again. */
  rest?: () => number;
};

/**
 * Plays a long recording round and round. Not `loop`: Safari leaves a gap at both ends of an mp3, so one copy is faded into the next.
 */
export class Tape {
  private context: BaseAudioContext;
  private out: AudioNode;
  private buffer: AudioBuffer;
  private options: Options;
  private now: { source: AudioBufferSourceNode; amp: GainNode } | null = null;
  /** Seconds of the recording still to come. */
  private left = 0;
  private seen: number;
  private speed = 1;
  private timer: ReturnType<typeof setInterval>;

  constructor(context: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, options: Options) {
    this.context = context;
    this.out = out;
    this.buffer = buffer;
    this.options = options;
    this.seen = context.currentTime;
    this.begin(0);
    this.timer = setInterval(() => this.turn(), 400);
  }

  private begin(wait: number): void {
    const { context, buffer, options, speed } = this;
    const at = context.currentTime + wait;
    const source = context.createBufferSource();
    const amp = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    amp.gain.setValueAtTime(options.overlap ? 0 : 1, at);
    if (options.overlap) amp.gain.linearRampToValueAtTime(1, at + options.overlap);
    source.connect(amp).connect(this.out);
    source.start(at);
    source.onended = () => amp.disconnect();
    this.now = { source, amp };
    this.left = buffer.duration + wait * speed;
  }

  private turn(): void {
    const { currentTime } = this.context;
    this.left -= (currentTime - this.seen) * this.speed;
    this.seen = currentTime;
    const { overlap, rest } = this.options;
    if (this.left > overlap * this.speed) return;
    if (this.now && overlap) {
      this.now.amp.gain.setValueAtTime(1, currentTime);
      this.now.amp.gain.linearRampToValueAtTime(0, currentTime + overlap);
    }
    this.begin(rest?.() ?? 0);
  }

  /** Faster is higher too, as on a machine that is wound too tight. */
  setSpeed(speed: number): void {
    this.speed = speed;
    this.now?.source.playbackRate.setTargetAtTime(speed, this.context.currentTime, 0.8);
  }

  stop(): void {
    clearInterval(this.timer);
    this.now?.source.stop();
    this.now = null;
  }
}
