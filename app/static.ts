/** The hiss between two stations. Made in code, and only heard while you turn the dial. */
let context: AudioContext | null = null, gain: GainNode | null = null;
export function hiss(level: number) {
  if (!context) {
    if (!level) return;
    context = new AudioContext(); gain = context.createGain(); gain.gain.value = 0;
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource(), tone = context.createBiquadFilter(); noise.buffer = buffer; noise.loop = true; tone.type = "bandpass"; tone.frequency.value = 2400; tone.Q.value = 0.4;
    noise.connect(tone).connect(gain).connect(context.destination); noise.start();
  }
  if (level) void context.resume();
  gain?.gain.setTargetAtTime(level, context.currentTime, 0.04);
}
