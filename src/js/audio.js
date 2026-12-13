/**
 * 经典圣诞原声 MP3 播放引擎 + Web Audio 八音盒兜底合成 + 音乐律动 FFT 分析 + 同调交互音效 + 自定义音频播放
 *
 * 内置 5 首经典圣诞曲目实录来源：Kevin MacLeod (incompetech.com), Creative Commons Attribution 4.0 License
 */

function noteToFreq(note) {
  if (!note) return 0;
  const map = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const m = /^([A-G][#b]?)(\d)$/.exec(note);
  if (!m) return 0;
  const midi = (parseInt(m[2], 10) + 1) * 12 + map[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 5 首经典圣诞真实录制曲目 + 兜底八音盒乐谱
export const SONGS = {
  silentNight: {
    id: 'silentNight',
    name: '平安夜 · Silent Night',
    shortName: '平安夜',
    file: './audio/silent-night.mp3',
    credit: 'Kevin MacLeod · CC BY 4.0',
    bpm: 96,
    notes: [
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'G3'],
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'G3'],
      ['D5', 2, 'G3'], ['D5', 1], ['B4', 3, 'D3'],
      ['C5', 2, 'C3'], ['C5', 1], ['G4', 3, 'E3'],
      ['A4', 2, 'F3'], ['A4', 1], ['C5', 1.5, 'A3'], ['B4', 0.5], ['A4', 1],
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'G3'],
      ['C5', 1.5, 'C3'], ['G4', 0.5], ['E4', 1], ['G4', 1.5, 'G3'], ['F4', 0.5], ['D4', 1],
      ['C4', 4, 'C3'], [null, 2],
    ],
  },
  jingleBells: {
    id: 'jingleBells',
    name: '铃儿响叮当 · Jingle Bells',
    shortName: '铃儿响叮当',
    file: './audio/jingle-bells.mp3',
    credit: 'Kevin MacLeod · CC BY 4.0',
    bpm: 138,
    notes: [
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'G3'],
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'G3'],
      ['E5', 1, 'C3'], ['G5', 1], ['C5', 1.5, 'E3'], ['D5', 0.5], ['E5', 4, 'G3'],
      ['F5', 1, 'F3'], ['F5', 1], ['F5', 1.5, 'A3'], ['F5', 0.5],
      ['F5', 1, 'F3'], ['E5', 1, 'C3'], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['G5', 1, 'G3'], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4, 'C3'], [null, 2],
    ],
  },
  merryXmas: {
    id: 'merryXmas',
    name: '圣诞快乐 · We Wish You',
    shortName: '圣诞快乐',
    file: './audio/we-wish-you.mp3',
    credit: 'Kevin MacLeod · CC BY 4.0',
    bpm: 128,
    notes: [
      ['G4', 1, 'C3'], ['C5', 1, 'C3'], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['A4', 1, 'F3'], ['A4', 1], ['A4', 1],
      ['D5', 1, 'G3'], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['B4', 1, 'G3'], ['G4', 1], ['G4', 1],
      ['E5', 1, 'C3'], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
      ['C5', 1, 'A3'], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
      ['A4', 1, 'F3'], ['D5', 1, 'G3'], ['B4', 1], ['C5', 3, 'C3'], [null, 1],
    ],
  },
  sugarPlum: {
    id: 'sugarPlum',
    name: '糖梅仙子 · Sugar Plum Fairy',
    shortName: '糖梅仙子',
    file: './audio/sugar-plum-fairy.mp3',
    credit: 'Tchaikovsky / Kevin MacLeod · CC BY 4.0',
    bpm: 120,
    notes: [
      ['G5', 0.5, 'E3'], ['E5', 0.5], ['G5', 1], ['F#5', 1, 'B3'], ['D#5', 1],
      ['E5', 1, 'E3'], ['D5', 0.5], ['D5', 0.5], ['D5', 2, 'G3'],
      ['C#5', 0.5, 'A3'], ['C#5', 0.5], ['C#5', 2], ['C5', 0.5], ['C5', 0.5], ['C5', 2],
      ['B4', 1, 'B3'], ['E5', 1], ['C5', 1], ['E5', 1], ['B4', 3, 'E3'], [null, 1],
    ],
  },
  deckTheHalls: {
    id: 'deckTheHalls',
    name: '装饰大厅 · Deck the Halls',
    shortName: '装饰大厅',
    file: './audio/deck-the-halls.mp3',
    credit: 'Kevin MacLeod · CC BY 4.0',
    bpm: 132,
    notes: [
      ['G5', 1.5, 'C3'], ['F5', 0.5], ['E5', 1], ['D5', 1],
      ['C5', 1, 'G3'], ['D5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5, 'G3'], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5, 'C3'], ['D5', 0.5],
      ['C5', 1, 'G3'], ['B4', 1], ['C5', 2, 'C3'], [null, 1],
    ],
  },
};

export const SONG_ORDER = ['silentNight', 'jingleBells', 'merryXmas', 'sugarPlum', 'deckTheHalls'];

/**
 * 读取离线单文件内嵌的音频库（offline.html 打包时由 build.py 写入 #xmas-audio-bank）
 */
function readEmbeddedAudioBank() {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById('xmas-audio-bank');
  if (!el || !el.textContent) return null;
  try {
    return JSON.parse(el.textContent);
  } catch {
    return null;
  }
}

export class XmasAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.analyser = null;
    this.freqData = null;

    this.isPlaying = false;
    this.songId = 'silentNight';
    this.noteIdx = 0;
    this.schedulerTimer = null;
    this.nextNoteTime = 0;

    // 内嵌离线音频银行（若存在）
    this.embeddedBank = readEmbeddedAudioBank();

    // 统一复用一个 HTMLAudioElement + MediaElementSourceNode，避免重复创建报 InvalidStateError
    this.bgmAudioEl = null;
    this.bgmMediaSource = null;
    this.currentAudioSrc = '';
    this.usingSynthFallback = false;

    // 用户自定义上传轨道
    this.customTrack = null; // { name, blob, url }

    // 辅助律动脉冲
    this.synthPulse = 0;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.88;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.78;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.82;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // 大厅混响（仅用于交互音效与八音盒兜底，真实 MP3 保持原汁原味不加糊）
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this._createReverbImpulse(2.2, 2.8);
    const reverbWet = this.ctx.createGain();
    reverbWet.gain.value = 0.3;

    this.musicGain.connect(this.analyser);
    this.sfxGain.connect(this.reverbNode);
    this.sfxGain.connect(this.masterGain);
    this.reverbNode.connect(reverbWet);
    reverbWet.connect(this.masterGain);

    this.analyser.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // 初始化复用型音频播放器
    this.bgmAudioEl = new Audio();
    this.bgmAudioEl.loop = true;
    this.bgmAudioEl.preload = 'auto';
    this.bgmAudioEl.crossOrigin = 'anonymous';
    this.bgmMediaSource = this.ctx.createMediaElementSource(this.bgmAudioEl);
    this.bgmMediaSource.connect(this.musicGain);
  }

  _createReverbImpulse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _resolveTrackSrc() {
    if (this.customTrack && this.customTrack.url) {
      return this.customTrack.url;
    }
    if (this.embeddedBank && this.embeddedBank[this.songId]) {
      return this.embeddedBank[this.songId];
    }
    const song = SONGS[this.songId] || SONGS.silentNight;
    return song.file || '';
  }

  async _playAudioElement() {
    this._ensureContext();
    const src = this._resolveTrackSrc();
    if (!src) {
      this.usingSynthFallback = true;
      this._startSynthLoop();
      return;
    }

    this._stopSynthLoop();
    this.usingSynthFallback = false;

    if (this.currentAudioSrc !== src) {
      this.currentAudioSrc = src;
      this.bgmAudioEl.src = src;
      this.bgmAudioEl.currentTime = 0;
    }

    try {
      await this.bgmAudioEl.play();
    } catch (err) {
      // 如果浏览器不支持或离线文件缺失音频资源，优雅回退至八音盒合成器
      console.warn('[XmasAudio] Audio playback fallback to synth:', err);
      this.usingSynthFallback = true;
      this._startSynthLoop();
    }
  }

  _playMusicBoxNote(freq, time, duration, volume = 0.24) {
    if (!freq || !this.ctx) return;
    const ctx = this.ctx;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(volume, time + 0.008);
    env.gain.exponentialRampToValueAtTime(volume * 0.28, time + 0.22);
    env.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(duration * 1.4, 1.35));

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.756, time);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(freq * 2.0, time);
    const octGain = ctx.createGain();
    octGain.gain.setValueAtTime(0.09, time);
    octGain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);
    osc3.connect(octGain);
    octGain.connect(env);
    env.connect(this.musicGain);
    env.connect(this.reverbNode);

    const stopAt = time + Math.max(duration * 1.5, 1.5);
    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  _startSynthLoop() {
    this._stopSynthLoop();
    const song = SONGS[this.songId] || SONGS.silentNight;
    this.nextNoteTime = this.ctx.currentTime + 0.05;

    const tick = () => {
      if (!this.isPlaying || !this.usingSynthFallback) return;
      const secPerBeat = 60 / song.bpm;
      while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
        const entry = song.notes[this.noteIdx % song.notes.length];
        const [melody, beats, bass] = entry;
        const dur = beats * secPerBeat;
        if (melody) {
          this._playMusicBoxNote(noteToFreq(melody), this.nextNoteTime, dur, 0.22);
          this.synthPulse = Math.min(1, this.synthPulse + 0.55);
        }
        if (bass) {
          this._playMusicBoxNote(noteToFreq(bass), this.nextNoteTime, dur * 1.3, 0.11);
        }
        this.nextNoteTime += dur;
        this.noteIdx = (this.noteIdx + 1) % song.notes.length;
      }
      this.schedulerTimer = setTimeout(tick, 65);
    };
    tick();
  }

  _stopSynthLoop() {
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  async play() {
    this._ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.isPlaying = true;
    await this._playAudioElement();
  }

  pause() {
    this.isPlaying = false;
    this._stopSynthLoop();
    if (this.bgmAudioEl) {
      this.bgmAudioEl.pause();
    }
  }

  async toggle() {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    await this.play();
    return true;
  }

  async setSong(songId) {
    if (!SONGS[songId]) return;
    this.songId = songId;
    this.noteIdx = 0;
    if (this.isPlaying && !this.customTrack) {
      await this._playAudioElement();
    }
  }

  async nextSong() {
    if (this.customTrack) {
      this.clearCustomTrack();
    }
    const idx = SONG_ORDER.indexOf(this.songId);
    const nextId = SONG_ORDER[(idx + 1) % SONG_ORDER.length];
    this.songId = nextId;
    this.noteIdx = 0;
    if (this.isPlaying) {
      await this._playAudioElement();
    } else {
      await this.play();
    }
    return nextId;
  }

  setCustomTrack(blob, name) {
    this.clearCustomTrack(false);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    this.customTrack = { blob, name: name || '自定义音乐', url };
    if (this.isPlaying) {
      this._playAudioElement().catch(() => {});
    }
  }

  clearCustomTrack(resumeBuiltIn = true) {
    if (this.customTrack && this.customTrack.url) {
      URL.revokeObjectURL(this.customTrack.url);
    }
    this.customTrack = null;
    this.currentAudioSrc = '';
    if (resumeBuiltIn && this.isPlaying) {
      this._playAudioElement().catch(() => {});
    }
  }

  getTrackLabel() {
    if (this.customTrack) return this.customTrack.name;
    return (SONGS[this.songId] || SONGS.silentNight).name;
  }

  getBeatEnergy() {
    this.synthPulse *= 0.92;
    if (!this.isPlaying || !this.analyser) return this.synthPulse * 0.4;

    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bins = Math.min(44, this.freqData.length);
    for (let i = 1; i < bins; i++) {
      sum += this.freqData[i];
    }
    const fftEnergy = Math.min(1, sum / (bins * 110));
    return Math.min(1, Math.max(fftEnergy, this.synthPulse * 0.65));
  }

  playStarChime() {
    this._ensureContext();
    const notes = ['C5', 'E5', 'G5', 'B5', 'D6', 'E6', 'G6', 'C7'];
    const now = this.ctx.currentTime + 0.01;
    notes.forEach((n, idx) => {
      const f = noteToFreq(n);
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14 * (1 - idx * 0.06), t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  playScatterSwoosh(toBurst) {
    this._ensureContext();
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const dur = 0.85;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(toBurst ? 360 : 1600, now);
    filter.frequency.exponentialRampToValueAtTime(toBurst ? 1900 : 340, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);

    const chord = toBurst ? ['G5', 'B5', 'D6'] : ['D6', 'B5', 'G5'];
    chord.forEach((n, i) => {
      const osc = ctx.createOscillator();
      const cg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteToFreq(n), now + i * 0.08);
      cg.gain.setValueAtTime(0.0001, now + i * 0.08);
      cg.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.01);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.9);
      osc.connect(cg);
      cg.connect(this.sfxGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.95);
    });
  }

  playCardSound(kind = 'pick') {
    this._ensureContext();
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const dur = 0.16;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = kind === 'flip' ? 2400 : 1800;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);

    const pitch = kind === 'pick' ? 'E6' : kind === 'flip' ? 'G6' : 'C6';
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteToFreq(pitch), now);
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.06, now + 0.008);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }
}
