// Gentle weather that drifts between clear, cloudy, light drizzle and fog. Never stormy.
export type WeatherKind = 'clear' | 'cloudy' | 'drizzle' | 'fog';

const TARGET: Record<WeatherKind, { cloud: number; rain: number; fog: number }> = {
  clear: { cloud: 0.15, rain: 0, fog: 0 },
  cloudy: { cloud: 0.8, rain: 0, fog: 0 },
  drizzle: { cloud: 1, rain: 1, fog: 0.15 },
  fog: { cloud: 0.45, rain: 0, fog: 1 },
};

export class Weather {
  kind: WeatherKind;
  cloud = 0.15;
  rain = 0;
  fog = 0;
  private timer: number;
  constructor(private forced: WeatherKind | null) {
    this.kind = forced ?? 'clear';
    const t = TARGET[this.kind];
    this.cloud = t.cloud; this.rain = t.rain; this.fog = t.fog;
    this.timer = 180 + Math.random() * 120;
  }
  /** gameDt: real seconds times the day speed, so faster days change weather faster too. */
  update(dt: number, gameDt: number) {
    if (!this.forced) {
      this.timer -= gameDt;
      if (this.timer <= 0) {
        const r = Math.random();
        // clear most of the time; a change of weather lasts 4 to 8 minutes
        this.kind = this.kind !== 'clear' ? 'clear' : r < 0.5 ? 'cloudy' : r < 0.75 ? 'drizzle' : 'fog';
        this.timer = this.kind === 'clear' ? 300 + Math.random() * 300 : 240 + Math.random() * 240;
      }
    }
    const t = TARGET[this.kind];
    const f = Math.min(1, dt / 12);
    this.cloud += (t.cloud - this.cloud) * f;
    this.rain += (t.rain - this.rain) * f;
    this.fog += (t.fog - this.fog) * f;
  }
}
