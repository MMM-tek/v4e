// V4E Professional Video Editor
// Bilingual EN/ES | Custom .v4e format | Crazy effects

class V4EEditor {
  constructor() {
    this.project = this.createNewProject();
    this.assets = new Map(); // id -> {file, url, type, duration, name}
    this.selectedClip = null;
    this.currentTime = 0;
    this.playing = false;
    this.lang = 'en';
    this.translations = this.getTranslations();
    this.zoom = 50; // pixels per second
    this.initUI();
    this.setupEventListeners();
    this.updateUI();
    this.render();
  }

  createNewProject() {
    return {
      name: "Untitled Project",
      width: 1280,
      height: 720,
      fps: 30,
      duration: 30,
      tracks: [
        { id: 'v1', type: 'video', name: 'Video 1', clips: [] },
        { id: 'a1', type: 'audio', name: 'Audio 1', clips: [] },
        { id: 'o1', type: 'overlay', name: 'Overlay', clips: [] }
      ]
    };
  }

  getTranslations() {
    return {
      en: {
        new: "New", open: "Open .v4e", save: "Save .v4e", export: "Export MP4",
        import: "Import Media", effects: "Effects", crazy: "Crazy Presets",
        preview: "Preview", timeline: "Timeline", play: "Play", pause: "Pause",
        addTrack: "Add Track", split: "Split", delete: "Delete",
        brightness: "Brightness", contrast: "Contrast", glitch: "Glitch",
        vhs: "VHS", pixelate: "Pixelate", blur: "Blur", text: "Text Overlay",
        cyberpunk: "Cyberpunk Glitch", matrix: "Matrix Rain", explosion: "Color Explosion",
        retro: "Retro VHS", psychedelic: "Psychedelic", project: "Project"
      },
      es: {
        new: "Nuevo", open: "Abrir .v4e", save: "Guardar .v4e", export: "Exportar MP4",
        import: "Importar Media", effects: "Efectos", crazy: "Presets Locos",
        preview: "Vista Previa", timeline: "Línea de Tiempo", play: "Reproducir", pause: "Pausa",
        addTrack: "Añadir Pista", split: "Dividir", delete: "Eliminar",
        brightness: "Brillo", contrast: "Contraste", glitch: "Glitch",
        vhs: "VHS", pixelate: "Pixelar", blur: "Desenfoque", text: "Texto",
        cyberpunk: "Glitch Cyberpunk", matrix: "Lluvia Matrix", explosion: "Explosión de Color",
        retro: "VHS Retro", psychedelic: "Psicodélico", project: "Proyecto"
      }
    };
  }

  t(key) {
    return this.translations[this.lang][key] || key;
  }

  initUI() {
    document.getElementById('langSelect').value = this.lang;
    this.updateLabels();
  }

  updateLabels() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = this.t(el.dataset.i18n);
    });
  }

  setupEventListeners() {
    document.getElementById('btnNew').onclick = () => this.newProject();
    document.getElementById('btnOpen').onclick = () => document.getElementById('fileOpen').click();
    document.getElementById('fileOpen').onchange = (e) => this.loadV4E(e.target.files[0]);
    document.getElementById('btnSave').onclick = () => this.saveV4E();
    document.getElementById('btnImport').onclick = () => document.getElementById('fileImport').click();
    document.getElementById('fileImport').onchange = (e) => this.importMedia(e.target.files);
    document.getElementById('btnPlay').onclick = () => this.togglePlay();
    document.getElementById('langSelect').onchange = (e) => {
      this.lang = e.target.value;
      this.updateLabels();
    };
    document.getElementById('btnCrazy').onclick = () => this.showCrazyPresets();

    // Timeline interactions
    const timeline = document.getElementById('timeline');
    timeline.addEventListener('click', (e) => this.handleTimelineClick(e));
    timeline.addEventListener('dragover', (e) => e.preventDefault());
    timeline.addEventListener('drop', (e) => this.handleDrop(e));
  }

  newProject() {
    if (confirm(this.lang === 'en' ? 'Create new project?' : '¿Crear nuevo proyecto?')) {
      this.project = this.createNewProject();
      this.assets.clear();
      this.selectedClip = null;
      this.currentTime = 0;
      this.renderTimeline();
      this.updateStatus('New project created');
    }
  }

  importMedia(files) {
    for (const file of files) {
      const id = 'asset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      const url = URL.createObjectURL(file);
      const type = file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : 'image';
      this.assets.set(id, { file, url, type, name: file.name, duration: 10 }); // duration estimated later
      this.addAssetToMediaBin(id);
    }
    this.updateStatus(`Imported ${files.length} media file(s)`);
  }

  addAssetToMediaBin(id) {
    const bin = document.getElementById('mediaBin');
    const asset = this.assets.get(id);
    const div = document.createElement('div');
    div.className = 'media-item';
    div.draggable = true;
    div.dataset.assetId = id;
    div.textContent = asset.name;
    div.ondragstart = (e) => e.dataTransfer.setData('assetId', id);
    bin.appendChild(div);
  }

  handleDrop(e) {
    e.preventDefault();
    const assetId = e.dataTransfer.getData('assetId');
    if (!assetId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const time = Math.max(0, (e.clientX - rect.left) / this.zoom);
    this.addClip(assetId, time, 'v1');
  }

  addClip(assetId, start, trackId) {
    const track = this.project.tracks.find(t => t.id === trackId);
    if (!track) return;
    const clip = {
      id: 'clip-' + Date.now(),
      assetId,
      start,
      duration: 5,
      inPoint: 0,
      effects: [],
      speed: 1,
      volume: 1,
      opacity: 1
    };
    track.clips.push(clip);
    this.renderTimeline();
  }

  renderTimeline() {
    const container = document.getElementById('timeline');
    container.innerHTML = '';
    this.project.tracks.forEach((track, ti) => {
      const trackEl = document.createElement('div');
      trackEl.className = 'track';
      trackEl.style.height = '60px';
      track.clips.forEach(clip => {
        const clipEl = document.createElement('div');
        clipEl.className = 'clip' + (this.selectedClip === clip ? ' selected' : '');
        clipEl.style.left = (clip.start * this.zoom) + 'px';
        clipEl.style.width = (clip.duration * this.zoom) + 'px';
        const asset = this.assets.get(clip.assetId);
        clipEl.textContent = asset ? asset.name : 'Clip';
        clipEl.onclick = (e) => {
          e.stopPropagation();
          this.selectClip(clip);
        };
        trackEl.appendChild(clipEl);
      });
      container.appendChild(trackEl);
    });
  }

  selectClip(clip) {
    this.selectedClip = clip;
    this.renderTimeline();
    this.showEffectsPanel();
  }

  showEffectsPanel() {
    const panel = document.getElementById('effectsPanel');
    panel.innerHTML = `<h3>${this.t('effects')}</h3>`;
    if (!this.selectedClip) return;
    const effects = ['brightness', 'contrast', 'glitch', 'vhs', 'pixelate', 'blur', 'text'];
    effects.forEach(type => {
      const btn = document.createElement('button');
      btn.textContent = '+ ' + this.t(type);
      btn.onclick = () => this.addEffect(type);
      panel.appendChild(btn);
    });
    // Show existing effects
    this.selectedClip.effects.forEach((fx, i) => {
      const div = document.createElement('div');
      div.className = 'effect-item';
      div.innerHTML = `<strong>${fx.type}</strong> <button onclick="editor.removeEffect(${i})">×</button>`;
      panel.appendChild(div);
    });
  }

  addEffect(type) {
    if (!this.selectedClip) return;
    this.selectedClip.effects.push({
      type,
      params: this.getDefaultParams(type),
      enabled: true
    });
    this.showEffectsPanel();
    this.updateStatus(`Added ${type} effect`);
  }

  getDefaultParams(type) {
    const defaults = {
      brightness: { value: 1 },
      contrast: { value: 1 },
      glitch: { intensity: 0.5 },
      vhs: { noise: 0.3 },
      pixelate: { size: 8 },
      blur: { radius: 4 },
      text: { content: 'Hello V4E', size: 48, color: '#ffffff' }
    };
    return defaults[type] || {};
  }

  removeEffect(index) {
    if (this.selectedClip) {
      this.selectedClip.effects.splice(index, 1);
      this.showEffectsPanel();
    }
  }

  showCrazyPresets() {
    const presets = [
      { name: 'cyberpunk', effects: [{type:'glitch', params:{intensity:0.8}}, {type:'vhs'}] },
      { name: 'matrix', effects: [{type:'text', params:{content:'MATRIX'}}] },
      { name: 'explosion', effects: [{type:'brightness', params:{value:2}}, {type:'glitch'}] },
      { name: 'retro', effects: [{type:'vhs'}, {type:'pixelate', params:{size:12}}] },
      { name: 'psychedelic', effects: [{type:'glitch', params:{intensity:1}}, {type:'blur'}] }
    ];
    const msg = this.lang === 'en' ? 'Apply crazy preset to selected clip?' : '¿Aplicar preset loco al clip seleccionado?';
    if (!this.selectedClip) {
      alert(this.lang === 'en' ? 'Select a clip first' : 'Selecciona un clip primero');
      return;
    }
    const choice = prompt(this.lang === 'en' ? 'Choose: cyberpunk, matrix, explosion, retro, psychedelic' : 'Elige: cyberpunk, matrix, explosion, retro, psychedelic');
    const preset = presets.find(p => p.name === choice);
    if (preset) {
      this.selectedClip.effects.push(...preset.effects.map(e => ({...e, enabled:true})));
      this.showEffectsPanel();
      this.updateStatus('Crazy preset applied!');
    }
  }

  togglePlay() {
    this.playing = !this.playing;
    if (this.playing) this.playLoop();
    document.getElementById('btnPlay').textContent = this.playing ? this.t('pause') : this.t('play');
  }

  playLoop() {
    if (!this.playing) return;
    this.currentTime += 1/30;
    if (this.currentTime > this.project.duration) this.currentTime = 0;
    this.render();
    requestAnimationFrame(() => this.playLoop());
  }

  render() {
    const canvas = document.getElementById('previewCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = this.project.width;
    canvas.height = this.project.height;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Find active clips at currentTime
    for (const track of this.project.tracks) {
      for (const clip of track.clips) {
        if (this.currentTime >= clip.start && this.currentTime < clip.start + clip.duration) {
          this.drawClip(ctx, clip, this.currentTime - clip.start);
        }
      }
    }
    // Playhead
    document.getElementById('timeDisplay').textContent = this.currentTime.toFixed(2) + 's';
  }

  drawClip(ctx, clip, localTime) {
    const asset = this.assets.get(clip.assetId);
    if (!asset) return;

    ctx.save();
    // Apply simple effects
    for (const fx of clip.effects) {
      if (!fx.enabled) continue;
      if (fx.type === 'brightness') ctx.filter = `brightness(${fx.params.value || 1})`;
      if (fx.type === 'contrast') ctx.filter += ` contrast(${fx.params.value || 1})`;
      if (fx.type === 'blur') ctx.filter += ` blur(${fx.params.radius || 0}px)`;
      if (fx.type === 'pixelate') {
        // Simple pixelate via scale
        const s = fx.params.size || 8;
        ctx.imageSmoothingEnabled = false;
      }
    }

    if (asset.type === 'image' || asset.type === 'video') {
      const img = new Image();
      img.src = asset.url;
      // For demo, draw if loaded; in real use video element or cached frames
      if (img.complete) ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
      else {
        img.onload = () => this.render();
        ctx.fillStyle = '#333';
        ctx.fillRect(100, 100, 200, 100);
        ctx.fillStyle = '#fff';
        ctx.fillText(asset.name, 110, 150);
      }
    }

    // Text effects
    for (const fx of clip.effects) {
      if (fx.type === 'text' && fx.enabled) {
        ctx.fillStyle = fx.params.color || '#fff';
        ctx.font = `${fx.params.size || 48}px Arial`;
        ctx.fillText(fx.params.content || 'V4E', 50, 100 + Math.sin(localTime * 5) * 20);
      }
      if (fx.type === 'glitch' && fx.enabled && Math.random() < (fx.params.intensity || 0.3)) {
        ctx.fillStyle = `rgba(${Math.random()*255},${Math.random()*255},${Math.random()*255},0.3)`;
        ctx.fillRect(Math.random()*ctx.canvas.width, Math.random()*100, 100, 5);
      }
    }
    ctx.restore();
  }

  async saveV4E() {
    const JSZip = window.JSZip;
    if (!JSZip) {
      alert('JSZip not loaded');
      return;
    }
    const zip = new JSZip();
    const manifest = {
      format: "v4e",
      version: "1.0",
      name: this.project.name,
      created: new Date().toISOString(),
      resolution: { width: this.project.width, height: this.project.height },
      fps: this.project.fps,
      duration: this.project.duration
    };
    zip.file("manifest.json", JSON.stringify(manifest, null, 2));
    zip.file("project.json", JSON.stringify(this.project, null, 2));

    // Add assets
    const assetsFolder = zip.folder("assets");
    for (const [id, asset] of this.assets) {
      if (asset.file) {
        assetsFolder.file(id + '.' + asset.name.split('.').pop(), asset.file);
      }
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (this.project.name || 'project') + '.v4e';
    a.click();
    this.updateStatus('Saved as .v4e');
  }

  async loadV4E(file) {
    if (!file) return;
    const JSZip = window.JSZip;
    const zip = await JSZip.loadAsync(file);
    const projectJson = await zip.file("project.json").async("string");
    this.project = JSON.parse(projectJson);
    // Note: assets would need to be re-extracted and object URLs created
    this.updateStatus('Loaded .v4e project (assets need re-import for full preview)');
    this.renderTimeline();
  }

  updateStatus(msg) {
    document.getElementById('status').textContent = msg;
  }

  updateUI() {
    this.renderTimeline();
    this.render();
  }
}

// Global instance
let editor;
window.addEventListener('DOMContentLoaded', () => {
  // Load JSZip
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  script.onload = () => {
    editor = new V4EEditor();
    window.editor = editor;
  };
  document.head.appendChild(script);
});
