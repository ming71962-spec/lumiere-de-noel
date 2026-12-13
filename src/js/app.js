import { XmasScene } from './scene.js';
import { PolaroidManager, DEFAULT_POLAROIDS } from './polaroids.js';
import { XmasAudioEngine, SONGS, SONG_ORDER } from './audio.js';
import { GestureController } from './gestures.js';
import {
  THEME_PRESETS,
  THEME_ORDER,
  getPresetPalette,
  derivePalette,
  applyPaletteToCSS,
} from './themes.js';
import {
  loadSettings,
  saveSettings,
  loadSavedPhotos,
  savePhotoItem,
  deletePhotoItem,
  clearSavedPhotos,
  loadSavedMusic,
  saveCustomMusic,
  clearCustomMusic,
} from './storage.js';
import { loadIncomingGift, exportOfflineHTML, createShareLink } from './share.js';

const $ = (id) => document.getElementById(id);

class XmasApp {
  constructor() {
    this.settings = loadSettings();
    this.isGiftViewer = false;
    this.giftAutoMusic = false;
    this.introFinished = false;
    this.introTimer = null;
    this.toastTimer = null;
    this.editingCardId = null;
    this._lastTargetHudId = null;
    this._lastTargetVisible = false;

    this.audio = new XmasAudioEngine();
    this._init().catch((err) => {
      console.error(err);
      this.toast('初始化遇到问题：' + (err.message || err));
    });
  }

  async _init() {
    // 1. 检查是否通过分享链接或离线礼盒打开
    let incomingItems = null;
    let incomingTrack = null;
    try {
      const incoming = await loadIncomingGift();
      if (incoming && incoming.gift) {
        this.isGiftViewer = true;
        this.settings = { ...this.settings, ...incoming.gift.settings };
        this.giftAutoMusic = incoming.gift.musicOn;
        incomingItems = incoming.gift.photos;
        incomingTrack = incoming.gift.customTrack;
      }
    } catch (err) {
      this.toast(err.message || '读取礼盒失败，已展示默认圣诞树');
    }

    // 2. 计算初始配色并同步 UI 变量
    const initPalette = this._resolvePalette();
    applyPaletteToCSS(initPalette);
    this._syncTitleDOM();

    // 3. 启动 Three.js 极致光影引擎
    this.xmasScene = new XmasScene($('scene-canvas'), initPalette, {
      onStarClick: () => {
        this.audio.playStarChime();
        this.toast('星瀑倾泻，愿你所愿皆成真 ✨');
      },
      onPolaroidClick: (id) => {
        this._handlePolaroidClick(id);
      },
      onPolaroidHover: (id) => {
        if (this.polaroids) this.polaroids.setHoveredId(id);
      },
      onBackgroundClick: () => {
        if (this.polaroids.focusedId) {
          this._closeFocusedCard();
        }
      },
      onPointerMove: (nx, ny) => {
        if (this.polaroids) this.polaroids.setPointerTilt(nx, ny);
      },
    });

    // 4. 初始化拍立得画廊
    this.polaroids = new PolaroidManager(this.xmasScene);
    if (incomingItems && incomingItems.length > 0) {
      await this.polaroids.loadItems(incomingItems);
    } else {
      const saved = await loadSavedPhotos();
      if (saved.length > 0) {
        await this.polaroids.loadItems(saved);
      } else {
        await this.polaroids.loadItems(DEFAULT_POLAROIDS.map((d, i) => ({ ...d, order: i })));
      }
    }

    // 5. 初始化音频曲目
    this.audio.setSong(this.settings.songId || 'silentNight');
    if (incomingTrack && incomingTrack.blob) {
      this.audio.setCustomTrack(incomingTrack.blob, incomingTrack.name);
    } else if (!this.isGiftViewer) {
      const savedMusic = await loadSavedMusic();
      if (savedMusic && savedMusic.blob) {
        this.audio.setCustomTrack(savedMusic.blob, savedMusic.name);
      }
    }

    // 6. 初始化手势控制器
    this.gestures = new GestureController({
      videoEl: $('gesture-video'),
      canvasEl: $('gesture-canvas'),
      onStatus: (msg) => {
        $('gesture-status').textContent = msg;
      },
      onPan: (yawDelta) => {
        if (!this.polaroids.focusedId) {
          this.xmasScene.setGestureYaw(yawDelta);
        }
      },
      onAim: (nx, ny) => {
        if (this.polaroids) this.polaroids.setGestureAim(nx, ny);
      },
      onGesture: (g) => this._handleGesture(g),
    });

    // 7. 构建 UI 并绑定事件
    this._renderThemePresets();
    this._renderSongChips();
    this._renderPhotoList();
    this._syncSettingsUI();
    this._bindUI();

    // 8. 启动渲染主循环
    this._startLoop();

    // 9. 播放电影感片头演出
    this._playIntro();
  }

  _resolvePalette() {
    if (this.settings.customColors) {
      return derivePalette(this.settings.customColors);
    }
    return getPresetPalette(this.settings.theme || 'champagne');
  }

  _syncTitleDOM() {
    $('display-title').textContent = this.settings.title || 'Merry Christmas';
    $('display-greeting').textContent = this.settings.greeting || '';
  }

  _syncSettingsUI() {
    $('input-title').value = this.settings.title || '';
    $('input-greeting').value = this.settings.greeting || '';
    $('btn-orbit').classList.toggle('active', this.settings.autoOrbit !== false);
    this.xmasScene.setAutoOrbit(this.settings.autoOrbit !== false);

    const pal = this._resolvePalette();
    $('color-tree').value = pal.tree;
    $('color-light').value = pal.light;
    $('color-accent').value = pal.accent;
    $('color-sky').value = pal.sky;

    this._syncMusicUI();
  }

  _syncMusicUI() {
    $('btn-music').dataset.active = String(this.audio.isPlaying);
    const label = this.audio.getTrackLabel();
    $('current-track-label').textContent = '当前曲目：' + label;
    $('np-title').textContent = label;
    $('now-playing-pill').classList.toggle('playing', this.audio.isPlaying);
    $('btn-clear-music').classList.toggle('hidden', !this.audio.customTrack);
    document.querySelectorAll('.song-chip').forEach((el) => {
      el.classList.toggle('active', !this.audio.customTrack && el.dataset.song === this.audio.songId);
    });
  }

  _playIntro() {
    this.introFinished = false;
    clearTimeout(this.introTimer);

    document.body.classList.add('intro-active');
    this.xmasScene.setScatter(false);
    this.xmasScene.setWake(0.12);
    this.xmasScene.camera.position.set(0, 1.55, 17.2);
    this.xmasScene.controls.target.set(0, 0.5, 0);

    // 2.65 秒后自动优雅推进并自上而下点亮圣诞树
    this.introTimer = setTimeout(() => {
      this._finishIntro(false);
    }, 2650);
  }

  _finishIntro(fromUserTap = false) {
    if (this.introFinished) return;
    this.introFinished = true;
    clearTimeout(this.introTimer);

    document.body.classList.remove('intro-active');
    this.xmasScene.setWake(1.0);
    this.xmasScene.flyCameraTo([0, 0.72, 13.8], [0, 0.35, 0]);
    this.xmasScene.triggerStarShower();

    if (fromUserTap) {
      this.audio.playStarChime();
      if (this.giftAutoMusic && !this.audio.isPlaying) {
        this.audio.play().then(() => this._syncMusicUI()).catch(() => {});
      }
    }
  }

  _startLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const energy = this.audio.getBeatEnergy();
      this.xmasScene.setBeat(energy);
      this.xmasScene.renderFrame((dt, elapsed) => {
        this.polaroids.update(dt, elapsed);
        this._syncTargetHud();
      });
    };
    tick();
  }

  /**
   * 实时同步“当前锁定抓取照片”的 3D 追踪浮标与底部目标提示胶囊
   */
  _syncTargetHud() {
    const state = this.polaroids.getTargetHudState();
    const reticle = $('target-reticle');
    const bar = $('target-lock-bar');

    const showBar = state.visible && this.introFinished && (state.scatterActive || this.polaroids.gestureActive);
    const showReticle = state.visible && state.inViewport && this.introFinished;

    if (showReticle) {
      reticle.classList.remove('hidden');
      const x = Math.max(88, Math.min(window.innerWidth - 88, state.screenX));
      const y = Math.max(66, Math.min(window.innerHeight - 135, state.screenY));
      reticle.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    } else {
      reticle.classList.add('hidden');
    }

    if (showBar !== this._lastTargetVisible) {
      this._lastTargetVisible = showBar;
      bar.classList.toggle('hidden', !showBar);
    }

    if (state.visible && state.id !== this._lastTargetHudId) {
      this._lastTargetHudId = state.id;
      const modeTag = state.isHovered ? '鼠标指向锁定' : this.polaroids.gestureActive ? '手势瞄准锁定' : '已锁定抓取目标';
      $('reticle-index').textContent = `#${state.index}`;
      $('reticle-caption').textContent = state.caption;
      $('target-eyebrow').textContent = `${modeTag} · #${state.index} / ${state.total}`;
      $('target-title').textContent = state.caption;
      if (state.thumbUrl) {
        $('target-thumb').src = state.thumbUrl;
      }
    } else if (!state.visible) {
      this._lastTargetHudId = null;
    }
  }

  _handlePolaroidClick(id) {
    if (!this.introFinished) {
      this._finishIntro(true);
      return;
    }
    if (this.polaroids.focusedId === id) {
      // 已聚焦时再点卡片本身，直接优雅翻面看背面悄悄话！
      const flipped = this.polaroids.toggleFlip();
      this.audio.playCardSound('flip');
      $('flip-label').textContent = flipped ? '翻回正面照片' : '翻面看悄悄话';
      return;
    }
    const item = this.polaroids.focus(id);
    if (!item) return;
    this.audio.playCardSound('pick');
    document.body.classList.add('polaroid-focused');
    $('polaroid-bar').classList.remove('hidden');
    $('flip-label').textContent = '翻面看悄悄话';
  }

  _closeFocusedCard() {
    if (!this.polaroids.focusedId) return;
    this.polaroids.unfocus();
    this.audio.playCardSound('drop');
    document.body.classList.remove('polaroid-focused');
    $('polaroid-bar').classList.add('hidden');
  }

  _handleGesture(g) {
    const names = { fist: '握拳 · 聚合', open: '张开 · 绽放', pinch: '捏合 · 拿照片', neutral: '识别中' };
    $('gesture-badge').textContent = names[g] || '识别中';

    if (g === 'fist') {
      if (this.polaroids.focusedId) this._closeFocusedCard();
      this.xmasScene.setScatter(false);
      $('btn-scatter').dataset.active = 'false';
      $('btn-scatter').querySelector('span').textContent = '绽放';
      this.audio.playScatterSwoosh(false);
    } else if (g === 'open') {
      if (this.polaroids.focusedId) this._closeFocusedCard();
      this.xmasScene.setScatter(true);
      $('btn-scatter').dataset.active = 'true';
      $('btn-scatter').querySelector('span').textContent = '聚合';
      this.audio.playScatterSwoosh(true);
    } else if (g === 'pinch') {
      if (!this.polaroids.focusedId) {
        const picked = this.polaroids.focusTargeted();
        if (picked) {
          this.audio.playCardSound('pick');
          document.body.classList.add('polaroid-focused');
          $('polaroid-bar').classList.remove('hidden');
          $('flip-label').textContent = '翻面看悄悄话';
          this.toast(`已抓取：${picked.caption || '回忆照片'}`);
        }
      }
    }
  }

  _renderThemePresets() {
    const wrap = $('theme-preset-list');
    wrap.innerHTML = '';
    for (const id of THEME_ORDER) {
      const preset = THEME_PRESETS[id];
      const btn = document.createElement('button');
      btn.className = 'theme-preset-btn' + (!this.settings.customColors && this.settings.theme === id ? ' active' : '');
      btn.dataset.theme = id;
      btn.innerHTML = `
        <div class="swatch-dots">${preset.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
        <span>${preset.name}</span>
      `;
      btn.addEventListener('click', () => {
        this.settings.theme = id;
        this.settings.customColors = null;
        if (!this.isGiftViewer) saveSettings({ theme: id, customColors: null });
        const pal = getPresetPalette(id);
        this.xmasScene.setPalette(pal);
        applyPaletteToCSS(pal);
        this._syncSettingsUI();
        wrap.querySelectorAll('.theme-preset-btn').forEach((b) => b.classList.toggle('active', b.dataset.theme === id));
      });
      wrap.appendChild(btn);
    }
  }

  _renderSongChips() {
    const wrap = $('song-chips');
    wrap.innerHTML = '';
    for (const id of SONG_ORDER) {
      const song = SONGS[id];
      const btn = document.createElement('button');
      btn.className = 'song-chip';
      btn.dataset.song = id;
      btn.textContent = song.name.split(' · ')[0];
      btn.addEventListener('click', async () => {
        if (this.audio.customTrack) {
          this.audio.clearCustomTrack();
          if (!this.isGiftViewer) await clearCustomMusic();
        }
        this.settings.songId = id;
        if (!this.isGiftViewer) saveSettings({ songId: id });
        this.audio.setSong(id);
        if (!this.audio.isPlaying) {
          await this.audio.play().catch(() => {});
        }
        this._syncMusicUI();
      });
      wrap.appendChild(btn);
    }
  }

  _renderPhotoList() {
    const wrap = $('photo-list');
    const items = this.polaroids.getItems();
    wrap.innerHTML = '';

    if (items.length === 0) {
      wrap.innerHTML = '<p class="hint-text">树上还没有拍立得，快上传照片或恢复默认明信片吧。</p>';
      return;
    }

    for (const it of items) {
      const row = document.createElement('div');
      row.className = 'photo-row';
      const typeLabel = it.mime && it.mime.startsWith('video/') ? '视频' : it.kind === 'demo' ? '明信片' : '照片';
      row.innerHTML = `
        <div class="photo-row-meta">
          <div class="photo-row-title">${this._escape(it.caption || '未命名回忆')}</div>
          <div class="photo-row-sub">${typeLabel} · ${it.backNote ? '含背面悄悄话' : '可添加悄悄话'}</div>
        </div>
        <div class="photo-row-actions">
          <button class="mini-btn" data-act="view">查看</button>
          <button class="mini-btn" data-act="edit">文字</button>
          <button class="mini-btn danger" data-act="del">摘下</button>
        </div>
      `;
      row.querySelector('[data-act="view"]').addEventListener('click', () => {
        this._closeDrawers();
        this._handlePolaroidClick(it.id);
      });
      row.querySelector('[data-act="edit"]').addEventListener('click', () => {
        this._openEditModal(it.id);
      });
      row.querySelector('[data-act="del"]').addEventListener('click', async () => {
        this.polaroids.removeItem(it.id);
        if (!this.isGiftViewer) await deletePhotoItem(it.id);
        this._renderPhotoList();
      });
      wrap.appendChild(row);
    }
  }

  _openEditModal(id) {
    const item = this.polaroids.getItems().find((x) => x.id === id);
    if (!item) return;
    this.editingCardId = id;
    $('input-card-caption').value = item.caption || '';
    $('input-card-back').value = item.backNote || '';
    $('modal-edit-card').classList.remove('hidden');
  }

  _closeDrawers() {
    $('drawer-photos').classList.add('hidden');
    $('drawer-more').classList.add('hidden');
  }

  _enterThemeMode(enter) {
    document.body.classList.toggle('theme-mode', enter);
    $('theme-dock').classList.toggle('hidden', !enter);
  }

  _bindUI() {
    // 片头任意点按跳过（且解锁礼盒音频）
    const skipHandler = () => {
      if (!this.introFinished) {
        this._finishIntro(true);
      } else if (this.giftAutoMusic && !this.audio.isPlaying) {
        this.giftAutoMusic = false;
        this.audio.play().then(() => this._syncMusicUI()).catch(() => {});
      }
    };
    window.addEventListener('pointerdown', skipHandler, { passive: true });

    // 主栏：绽放/聚合
    $('btn-scatter').addEventListener('click', () => {
      const scattered = this.xmasScene.toggleScatter();
      $('btn-scatter').dataset.active = String(scattered);
      $('btn-scatter').querySelector('span').textContent = scattered ? '聚合' : '绽放';
      this.audio.playScatterSwoosh(scattered);
    });

    // 主栏：音乐
    $('btn-music').addEventListener('click', async () => {
      const playing = await this.audio.toggle();
      this._syncMusicUI();
      this.toast(playing ? `正在播放：${this.audio.getTrackLabel()}` : '已暂停音乐');
    });

    // 主栏：拍立得抽屉
    $('btn-photos').addEventListener('click', () => {
      const target = $('drawer-photos');
      const open = target.classList.contains('hidden');
      this._closeDrawers();
      if (open) {
        this._renderPhotoList();
        target.classList.remove('hidden');
      }
    });

    // 主栏：配色模式
    $('btn-theme').addEventListener('click', () => {
      this._closeDrawers();
      this._enterThemeMode(true);
    });
    $('btn-theme-done').addEventListener('click', () => this._enterThemeMode(false));

    // 自定义 4 主色实时派生
    const onCustomColor = () => {
      const custom = {
        tree: $('color-tree').value,
        light: $('color-light').value,
        accent: $('color-accent').value,
        sky: $('color-sky').value,
      };
      this.settings.customColors = custom;
      if (!this.isGiftViewer) saveSettings({ customColors: custom });
      const pal = derivePalette(custom);
      this.xmasScene.setPalette(pal);
      applyPaletteToCSS(pal);
      document.querySelectorAll('.theme-preset-btn').forEach((b) => b.classList.remove('active'));
    };
    ['color-tree', 'color-light', 'color-accent', 'color-sky'].forEach((id) => {
      $(id).addEventListener('input', onCustomColor);
    });

    // 主栏：摄像头手势
    $('btn-gesture').addEventListener('click', async () => {
      if (this.gestures.active) {
        this.gestures.stop();
        this.polaroids.setGestureActive(false);
        $('gesture-hud').classList.add('hidden');
        $('btn-gesture').dataset.active = 'false';
        this.toast('已关闭手势识别');
        return;
      }
      $('gesture-hud').classList.remove('hidden');
      $('btn-gesture').dataset.active = 'true';
      try {
        await this.gestures.start();
        this.polaroids.setGestureActive(true);
      } catch (err) {
        this.polaroids.setGestureActive(false);
        $('gesture-hud').classList.add('hidden');
        $('btn-gesture').dataset.active = 'false';
        this.toast('无法启动手势：' + (err.message || '请确认已授予摄像头权限并联网加载模型'));
      }
    });

    // 绽放目标锁定胶囊控制（上一张 / 下一张 / 抓取此张）
    $('btn-target-prev').addEventListener('click', () => {
      this.polaroids.cycleTarget(-1);
    });
    $('btn-target-next').addEventListener('click', () => {
      this.polaroids.cycleTarget(1);
    });
    $('btn-target-grab').addEventListener('click', () => {
      const picked = this.polaroids.focusTargeted();
      if (!picked) return;
      this.audio.playCardSound('pick');
      document.body.classList.add('polaroid-focused');
      $('polaroid-bar').classList.remove('hidden');
      $('flip-label').textContent = '翻面看悄悄话';
    });

    // 右下角快捷切歌
    $('btn-next-song').addEventListener('click', async () => {
      if (this.audio.customTrack) {
        if (!this.isGiftViewer) await clearCustomMusic();
      }
      const nextId = await this.audio.nextSong();
      this.settings.songId = nextId;
      if (!this.isGiftViewer) saveSettings({ songId: nextId });
      this._syncMusicUI();
      this.toast(`正在播放：${this.audio.getTrackLabel()}`);
    });

    // 主栏：礼盒抽屉
    $('btn-more').addEventListener('click', () => {
      const target = $('drawer-more');
      const open = target.classList.contains('hidden');
      this._closeDrawers();
      if (open) target.classList.remove('hidden');
    });

    // 关闭抽屉按钮
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
    });

    // 右上角：洒金粉 / 自动环绕 / 纯净模式
    $('btn-star-wish').addEventListener('click', () => {
      this.xmasScene.triggerStarShower();
      this.audio.playStarChime();
    });
    $('btn-orbit').addEventListener('click', () => {
      const next = !this.xmasScene.autoOrbit;
      this.xmasScene.setAutoOrbit(next);
      this.settings.autoOrbit = next;
      if (!this.isGiftViewer) saveSettings({ autoOrbit: next });
      $('btn-orbit').classList.toggle('active', next);
    });
    $('btn-clean').addEventListener('click', () => {
      this._closeDrawers();
      document.body.classList.add('clean-mode');
      this.toast('已进入纯净录屏模式，按 H 恢复界面');
    });
    $('btn-exit-clean').addEventListener('click', () => {
      document.body.classList.remove('clean-mode');
    });

    // 拍立得聚焦操作栏
    $('btn-card-flip').addEventListener('click', () => {
      const flipped = this.polaroids.toggleFlip();
      this.audio.playCardSound('flip');
      $('flip-label').textContent = flipped ? '翻回正面照片' : '翻面看悄悄话';
    });
    $('btn-card-edit').addEventListener('click', () => {
      if (this.polaroids.focusedId) this._openEditModal(this.polaroids.focusedId);
    });
    $('btn-card-delete').addEventListener('click', async () => {
      const id = this.polaroids.focusedId;
      if (!id) return;
      this._closeFocusedCard();
      this.polaroids.removeItem(id);
      if (!this.isGiftViewer) await deletePhotoItem(id);
      this._renderPhotoList();
      this.toast('已从树上摘下卡片');
    });
    $('btn-card-close').addEventListener('click', () => this._closeFocusedCard());

    // 编辑文字弹窗
    $('btn-edit-cancel').addEventListener('click', () => $('modal-edit-card').classList.add('hidden'));
    $('btn-edit-save').addEventListener('click', async () => {
      const id = this.editingCardId;
      if (!id) return;
      const cap = $('input-card-caption').value.trim();
      const back = $('input-card-back').value.trim();
      this.polaroids.updateItemText(id, cap, back);
      const item = this.polaroids.getItems().find((x) => x.id === id);
      if (item && !this.isGiftViewer) {
        await savePhotoItem(item);
      }
      this._renderPhotoList();
      $('modal-edit-card').classList.add('hidden');
      this.toast('已更新卡片手写文字');
    });

    // 上传照片与视频
    $('input-media-files').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;

      // 如果当前全是默认演示明信片，首次上传时先保留或按序追加（不超过 24 张）
      let added = 0;
      const today = new Date();
      const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;

      for (const file of files) {
        if (this.polaroids.getItems().length >= 24) {
          this.toast('最多挂 24 张拍立得，超出部分未添加');
          break;
        }
        const item = {
          id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
          kind: 'media',
          mime: file.type || 'image/jpeg',
          blob: file,
          caption: file.name.replace(/\.[^.]+$/, '').slice(0, 20),
          backNote: '愿这份冬日记忆，如星光般长存。',
          date: dateStr,
          order: Date.now() + added,
        };
        await this.polaroids.addItem(item);
        if (!this.isGiftViewer) await savePhotoItem(item);
        added++;
      }
      if (added > 0) {
        this._renderPhotoList();
        this.toast(`已挂上 ${added} 张新的拍立得卡片 ✨`);
      }
    });

    // 恢复默认 6 张明信片
    $('btn-restore-demos').addEventListener('click', async () => {
      if (!this.isGiftViewer) await clearSavedPhotos();
      await this.polaroids.loadItems(DEFAULT_POLAROIDS.map((d, i) => ({ ...d, order: i })));
      this._renderPhotoList();
      this.toast('已恢复默认 6 张冬日明信片');
    });

    // 标题与祝福语实时修改
    $('input-title').addEventListener('input', (e) => {
      this.settings.title = e.target.value;
      this._syncTitleDOM();
      if (!this.isGiftViewer) saveSettings({ title: this.settings.title });
    });
    $('input-greeting').addEventListener('input', (e) => {
      this.settings.greeting = e.target.value;
      this._syncTitleDOM();
      if (!this.isGiftViewer) saveSettings({ greeting: this.settings.greeting });
    });
    $('btn-replay-intro').addEventListener('click', () => {
      this._closeDrawers();
      this._playIntro();
    });

    // 上传自定义音乐
    $('input-music-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      this.audio.setCustomTrack(file, file.name.replace(/\.[^.]+$/, ''));
      if (!this.isGiftViewer) await saveCustomMusic(file, file.name.replace(/\.[^.]+$/, ''));
      await this.audio.play().catch(() => {});
      this._syncMusicUI();
      this.toast('已切换为自定义音乐：' + this.audio.getTrackLabel());
    });

    $('btn-clear-music').addEventListener('click', async () => {
      this.audio.clearCustomTrack();
      if (!this.isGiftViewer) await clearCustomMusic();
      this._syncMusicUI();
      this.toast('已恢复内置八音盒曲目');
    });

    // 导出离线单文件 HTML
    $('btn-export-offline').addEventListener('click', async () => {
      this.toast('正在打包离线圣诞礼盒…');
      try {
        const bytes = await exportOfflineHTML({
          settings: this.settings,
          items: this.polaroids.getItems(),
          customTrack: this.audio.customTrack,
          musicOn: this.audio.isPlaying,
        });
        this.toast(`离线礼盒已导出 (${(bytes / 1024 / 1024).toFixed(2)} MB)，双击即可打开 ✨`);
      } catch (err) {
        this.toast(err.message || '导出失败');
      }
    });

    // 生成在线分享链接
    $('btn-share-link').addEventListener('click', async () => {
      this.toast('正在上传礼盒生成链接…');
      try {
        const res = await createShareLink({
          settings: this.settings,
          items: this.polaroids.getItems(),
          customTrack: this.audio.customTrack,
          musicOn: this.audio.isPlaying,
        });
        $('share-result-url').value = res.url;
        $('share-result-box').classList.remove('hidden');
        try {
          await navigator.clipboard.writeText(res.url);
          this.toast(`分享链接已复制（${res.expiresDays} 天有效）✨`);
        } catch {
          this.toast(`分享链接已生成（${res.expiresDays} 天有效）`);
        }
      } catch (err) {
        this.toast(err.message || '在线分享服务暂不可用');
      }
    });

    $('btn-copy-link').addEventListener('click', async () => {
      const val = $('share-result-url').value;
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        this.toast('已复制链接到剪贴板');
      } catch {
        $('share-result-url').select();
        document.execCommand('copy');
        this.toast('已复制链接');
      }
    });

    // 快捷键：Esc 退出配色/聚焦/抽屉，H 切换纯净模式，S 洒金粉，Space 绽放/聚合
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Escape') {
        if (!$('modal-edit-card').classList.contains('hidden')) {
          $('modal-edit-card').classList.add('hidden');
        } else if (document.body.classList.contains('theme-mode')) {
          this._enterThemeMode(false);
        } else if (this.polaroids.focusedId) {
          this._closeFocusedCard();
        } else if (document.body.classList.contains('clean-mode')) {
          document.body.classList.remove('clean-mode');
        } else {
          this._closeDrawers();
        }
      } else if (e.key === 'h' || e.key === 'H') {
        const clean = document.body.classList.toggle('clean-mode');
        if (clean) this._closeDrawers();
      } else if (e.key === 's' || e.key === 'S') {
        this.xmasScene.triggerStarShower();
        this.audio.playStarChime();
      } else if (e.code === 'Space') {
        e.preventDefault();
        $('btn-scatter').click();
      } else if (e.key === 'Enter' && this.xmasScene.scatter > 0.25 && !this.polaroids.focusedId) {
        $('btn-target-grab').click();
      } else if (e.key === 'ArrowLeft' && this.xmasScene.scatter > 0.25 && !this.polaroids.focusedId) {
        this.polaroids.cycleTarget(-1);
      } else if (e.key === 'ArrowRight' && this.xmasScene.scatter > 0.25 && !this.polaroids.focusedId) {
        this.polaroids.cycleTarget(1);
      }
    });
  }

  _escape(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }
}

new XmasApp();
