const NOISE_WORKLET_NAME = 'neuroflow-noise-processor'

const NOISE_WORKLET_SOURCE = `
class NeuroflowNoiseProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {
        name: 'volume',
        defaultValue: 1,
        minValue: 0,
        maxValue: 1,
        automationRate: 'a-rate'
      }
    ];
  }

  constructor() {
    super();
    this.color = 'pink';
    this.pink0 = 0;
    this.pink1 = 0;
    this.pink2 = 0;
    this.pink3 = 0;
    this.pink4 = 0;
    this.pink5 = 0;
    this.pink6 = 0;
    this.brown = 0;
    this.port.onmessage = (event) => {
      if (event.data && event.data.type === 'set-color') {
        this.color = event.data.color;
      }
    };
  }

  process(_inputs, outputs, parameters) {
    const output = outputs[0];
    const volume = parameters.volume;

    for (let channelIndex = 0; channelIndex < output.length; channelIndex += 1) {
      const channel = output[channelIndex];

      for (let sampleIndex = 0; sampleIndex < channel.length; sampleIndex += 1) {
        const gain = volume.length > 1 ? volume[sampleIndex] : volume[0];
        channel[sampleIndex] = this.nextSample() * gain;
      }
    }

    return true;
  }

  nextSample() {
    const white = Math.random() * 2 - 1;

    if (this.color === 'white') {
      return white;
    }

    if (this.color === 'brown') {
      this.brown = (this.brown + 0.02 * white) / 1.02;
      return this.brown * 3.5;
    }

    this.pink0 = 0.99886 * this.pink0 + white * 0.0555179;
    this.pink1 = 0.99332 * this.pink1 + white * 0.0750759;
    this.pink2 = 0.96900 * this.pink2 + white * 0.1538520;
    this.pink3 = 0.86650 * this.pink3 + white * 0.3104856;
    this.pink4 = 0.55000 * this.pink4 + white * 0.5329522;
    this.pink5 = -0.7616 * this.pink5 - white * 0.0168980;

    const pink = this.pink0 + this.pink1 + this.pink2 + this.pink3 + this.pink4 + this.pink5 + this.pink6 + white * 0.5362;
    this.pink6 = white * 0.115926;
    return pink * 0.11;
  }
}

registerProcessor('${NOISE_WORKLET_NAME}', NeuroflowNoiseProcessor);
`

let noiseWorkletUrl: string | undefined
const loadedContexts = new WeakSet<AudioContext>()

export function getNoiseWorkletName(): string {
  return NOISE_WORKLET_NAME
}

export async function registerNoiseWorklet(context: AudioContext): Promise<void> {
  if (loadedContexts.has(context)) {
    return
  }

  if (!context.audioWorklet) {
    throw new Error('AudioWorklet is not available in this AudioContext')
  }

  noiseWorkletUrl ??= URL.createObjectURL(
    new Blob([NOISE_WORKLET_SOURCE], { type: 'application/javascript' }),
  )

  await context.audioWorklet.addModule(noiseWorkletUrl)
  loadedContexts.add(context)
}

export function revokeNoiseWorkletUrl(): void {
  if (!noiseWorkletUrl) {
    return
  }

  URL.revokeObjectURL(noiseWorkletUrl)
  noiseWorkletUrl = undefined
}
