class AlarmSound {
  constructor() {
    this.audio = null;
    this.unlocked = false;
    this.wanted = false;
    this.retryTimer = null;
    this.onStatusChange = null;
  }

  mount() {
    this.audio = document.getElementById('alarmAudio');
    if (!this.audio) {
      this.audio = new Audio('/sounds/alarm.mp3');
      this.audio.loop = true;
      this.audio.preload = 'auto';
      document.body.appendChild(this.audio);
    }

    this.audio.addEventListener('error', () => {
      this.setStatus('error', 'Alarm sound failed to load. Refresh the page.');
    });

    this.audio.addEventListener('canplaythrough', () => {
      if (!this.wanted) {
        this.setStatus('ready', 'Alarm sound loaded.');
      }
    });

    const unlock = () => this.unlock();
    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);
    document.addEventListener('keydown', unlock);

    this.audio.load();

    setTimeout(() => {
      if (this.audio.readyState >= 2) {
        this.setStatus('ready', 'Alarm sound loaded. Click "Test alarm sound" once to enable audio.');
      }
    }, 800);
  }

  setStatus(state, message) {
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(state, message);
    }
  }

  async unlock() {
    if (this.unlocked || !this.audio) return;

    try {
      this.audio.muted = true;
      await this.audio.play();
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio.muted = false;
      this.unlocked = true;
      this.setStatus('ready', 'Audio enabled — alarm will play automatically.');

      if (this.wanted) {
        await this.startPlayback();
      }
    } catch {
      // Still blocked — will retry on next interaction
    }
  }

  async startPlayback() {
    if (!this.audio) return false;

    this.audio.muted = false;
    this.audio.currentTime = 0;

    try {
      await this.audio.play();
      this.clearRetry();
      this.setStatus('playing', 'Alarm is sounding!');
      return true;
    } catch {
      this.setStatus('blocked', 'Click anywhere on this page to enable the alarm sound.');
      this.scheduleRetry();
      return false;
    }
  }

  scheduleRetry() {
    if (this.retryTimer) return;

    this.retryTimer = setInterval(async () => {
      if (!this.wanted) {
        this.clearRetry();
        return;
      }

      try {
        this.audio.muted = false;
        this.audio.currentTime = 0;
        await this.audio.play();
        this.clearRetry();
        this.setStatus('playing', 'Alarm is sounding!');
      } catch {
        // Keep waiting for a user gesture
      }
    }, 400);
  }

  clearRetry() {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }

  async play() {
    this.wanted = true;
    await this.startPlayback();
  }

  stop() {
    this.wanted = false;
    this.clearRetry();

    if (!this.audio) return;

    this.audio.pause();
    this.audio.currentTime = 0;
    this.setStatus('ready', 'Alarm stopped.');
  }
}

window.alarmSound = new AlarmSound();
