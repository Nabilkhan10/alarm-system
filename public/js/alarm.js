class AlarmSound {
  constructor() {
    this.audio = new Audio('/sounds/alarm.mp3');
    this.audio.loop = true;
    this.audio.volume = 1.0;
    this.playing = false;
  }

  init() {
    this.audio.load();
  }

  play() {
    if (this.playing) return;
    this.playing = true;
    this.audio.currentTime = 0;
    this.audio.play().catch(() => {
      // Autoplay blocked until user interacts — retry on next click
      this.playing = false;
    });
  }

  stop() {
    this.playing = false;
    this.audio.pause();
    this.audio.currentTime = 0;
  }
}

window.alarmSound = new AlarmSound();
