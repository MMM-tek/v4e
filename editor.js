// V4E Professional Video Editor v2 - Fully Custom UI
// No native HTML menus. Custom controls throughout.

class V4EEditor {
  constructor() {
    this.project = this.createNewProject();
    this.assets = new Map();
    this.fonts = new Map();
    this.selectedClip = null;
    this.currentTime = 0;
    this.playing = false;
    this.lang = 'en';
    this.translations = this.getTranslations();
    this.zoom = 40;
    this.isDraggingPlayhead = false;
    this.dragClip = null;
    this.dragStartX = 0;
    this.dragStartTime = 0;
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
        { id: 'o1', type: 'overlay', name: 'Overlay / Text', clips: [] },
        { id: 'bg', type: 'background', name: 'Background', clips: [] }
      ]
    };
  }

  getTranslations() {
    return {
      en: { new: "New", open: "Open .v4e", save: "Save .v4e", import: "Import Media", crazy: "Crazy Presets", library: "Library", timeline: "Timeline", play: "Play", pause: "Pause", effects: "Effects" },
      es: { new: "Nuevo", open: "Abrir .v4e", save: "Guardar .v4e", import: "Importar Media", crazy: "Presets Locos", library: "Biblioteca", timeline: "Línea de Tiempo", play: "Reproducir", pause: "Pausa", effects: "Efectos" }
    };
  }

  t(key) { return this.translations[this.lang][key] || key; }

  initUI() {
    this.updateLabels();
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.lang = btn.dataset.lang;
        this.updateLabels();
      };
    });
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
    document.getElementById('btnCrazy').onclick = () => this.showCrazyPresets();
    document.getElementById('btnAddSolid').onclick = () => this.addGeneratorClip('solid');
    document.getElementById('btnAddText').onclick = () => this.addGeneratorClip('text');
    document.getElementById('btnAddGradient').onclick = () => this.addGeneratorClip('gradient');
    document.getElementById('btnImportFont').onclick = () => document.getElementById('fileFont').click();
    document.getElementById('fileFont').onchange = (e) => this.importFont(e.target.files[0]);
    document.getElementById('btnSplit').onclick = () => this.splitAtPlayhead();
    document.getElementById('btnDelete').onclick = () => this.deleteSelected();
    document.getElementById('btnAddTrack').onclick = () => this.addTrack();

    const zoomTrack = document.getElementById('zoomTrack');
    zoomTrack.onclick = (e) => {
      const rect = zoomTrack.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      this.zoom = 20 + pct * 130;
      document.getElementById('zoomFill').style.width = (pct * 100) + '%';
      document.getElementById('zoomThumb').style.left = (pct * 100) + '%';
      this.renderTimeline();
    };

    const seekTrack = document.getElementById('seekTrack');
    const updateSeek = (e) => {
      const rect = seekTrack.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      this.currentTime = pct * this.project.duration;
      this.render();
      this.updatePlayhead();
    };
    seekTrack.onmousedown = (e) => {
      updateSeek(e);
      const move = (ev) => updateSeek(ev);
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    };

    const timeline = document.getElementById('timeline');
    timeline.addEventListener('mousedown', (e) => this.onTimelineMouseDown(e));
    timeline.addEventListener('mousemove', (e) => this.onTimelineMouseMove(e));
    timeline.addEventListener('mouseup', () => this.onTimelineMouseUp());
    timeline.addEventListener('mouseleave', () => this.onTimelineMouseUp());
    document.getElementById('ruler').addEventListener('click', (e) => this.seekFromEvent(e));
  }

  newProject() {
    if (confirm(this.lang === 'en' ? 'Create new project?' : '¿Crear nuevo proyecto?')) {
      this.project = this.createNewProject();
      this.assets.clear();
      this.fonts.clear();
      this.selectedClip = null;
      this.currentTime = 0;
      this.renderTimeline();
      this.renderInspector();
      this.updateStatus('New project created');
    }
  }

  importMedia(files) {
    for (const file of files) {
      const id = 'asset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      const url = URL.createObjectURL(file);
      let type = 'image';
      if (file.type.startsWith('video')) type = 'video';
      else if (file.type.startsWith('audio')) type = 'audio';
      else if (file.name.match(/\.(ttf|otf|woff2?)$/i)) type = 'font';
      this.assets.set(id, { file, url, type, name: file.name, duration: type === 'video' || type === 'audio' ? 10 : 5 });
      this.addAssetToMediaBin(id);
    }
    this.updateStatus(`Imported ${files.length} file(s)`);
  }

  importFont(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const name = file.name.replace(/\.[^.]+$/, '');
    const fontFace = new FontFace(name, `url(${url})`);
    fontFace.load().then(loaded => {
      document.fonts.add(loaded);
      this.fonts.set(name, url);
      this.updateStatus(`Font "${name}" imported`);
    }).catch(() => this.updateStatus('Failed to load font'));
  }

  addAssetToMediaBin(id) {
    const bin = document.getElementById('mediaBin');
    const placeholder = bin.querySelector('.placeholder');
    if (placeholder) placeholder.remove();
    const asset = this.assets.get(id);
    const div = document.createElement('div');
    div.className = 'media-item';
    div.draggable = true;
    div.dataset.assetId = id;
    div.textContent = asset.name;
    div.ondragstart = (e) => {
      e.dataTransfer.setData('assetId', id);
      e.dataTransfer.setData('type', 'asset');
    };
    bin.appendChild(div);
  }

  addGeneratorClip(type) {
    const start = this.currentTime;
    const track = this.project.tracks.find(t => t.type === 'overlay' || t.type === 'background') || this.project.tracks[0];
    const clip = {
      id: 'clip-' + Date.now(),
      type: type,
      start,
      duration: 5,
      inPoint: 0,
      effects: [],
      opacity: 1,
      params: this.getGeneratorParams(type)
    };
    track.clips.push(clip);
    this.selectClip(clip);
    this.renderTimeline();
    this.updateStatus(`Added ${type} clip`);
  }

  getGeneratorParams(type) {
    if (type === 'solid') return { color: '#ff2e63' };
    if (type === 'text') return { content: 'Hello V4E', size: 64, color: '#ffffff', font: 'Arial', x: 100, y: 200 };
    if (type === 'gradient') return { color1: '#00d4ff', color2: '#ff2e63', angle: 45 };
    return {};
  }

  onTimelineMouseDown(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + e.currentTarget.scrollLeft;
    const time = Math.max(0, x / this.zoom);

    for (const track of this.project.tracks) {
      for (const clip of track.clips) {
        const clipLeft = clip.start * this.zoom;
        const clipRight = (clip.start + clip.duration) * this.zoom;
        if (x >= clipLeft && x <= clipRight && Math.abs(e.clientY - e.currentTarget.getBoundingClientRect().top - 40) < 60) {
          this.selectClip(clip);
          this.dragClip = clip;
          this.dragStartX = x;
          this.dragStartTime = clip.start;
          return;
        }
      }
    }

    this.currentTime = time;
    this.render();
    this.updatePlayhead();
    this.isDraggingPlayhead = true;
  }

  onTimelineMouseMove(e) {
    if (this.dragClip) {
      const rect = document.getElementById('timeline').getBoundingClientRect();
      const x = e.clientX - rect.left + document.getElementById('timeline').scrollLeft;
      const delta = (x - this.dragStartX) / this.zoom;
      this.dragClip.start = Math.max(0, this.dragStartTime + delta);
      this.renderTimeline();
      this.render();
    } else if (this.isDraggingPlayhead) {
      this.seekFromEvent(e);
    }
  }

  onTimelineMouseUp() {
    this.dragClip = null;
    this.isDraggingPlayhead = false;
  }

  seekFromEvent(e) {
    const el = document.getElementById('timeline');
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left + el.scrollLeft;
    this.currentTime = Math.max(0, Math.min(this.project.duration, x / this.zoom));
    this.render();
    this.updatePlayhead();
  }

  updatePlayhead() {
    const playhead = document.getElementById('playhead');
    if (playhead) playhead.style.left = (this.currentTime * this.zoom) + 'px';
    document.getElementById('timeDisplay').textContent = this.currentTime.toFixed(2) + 's';
    const pct = this.project.duration > 0 ? (this.currentTime / this.project.duration) * 100 : 0;
    const fill = document.getElementById('seekFill');
    const thumb = document.getElementById('seekThumb');
    if (fill) fill.style.width = pct + '%';
    if (thumb) thumb.style.left = pct + '%';
  }

  togglePlay() {
    this.playing = !this.playing;
    if (this.playing) this.playLoop();
    document.getElementById('btnPlay').textContent = this.playing ? '❚❚' : '▶';
  }

  selectClip(clip) {
    this.selectedClip = clip;
    this.renderTimeline();
    this.renderInspector();
  }

  renderTimeline() {
    const container = document.getElementById('timeline');
    const playhead = document.getElementById('playhead');
    container.innerHTML = '';
    container.appendChild(playhead);

    this.project.tracks.forEach((track) => {
      const trackEl = document.createElement('div');
      trackEl.className = 'track';
      trackEl.dataset.trackId = track.id;
      track.clips.forEach(clip => {
        const clipEl = document.createElement('div');
        clipEl.className = 'clip' + (this.selectedClip === clip ? ' selected' : '');
        clipEl.style.left = (clip.start * this.zoom) + 'px';
        clipEl.style.width = Math.max(20, clip.duration * this.zoom) + 'px';
        let label = clip.type || 'Clip';
        if (clip.assetId) {
          const asset = this.assets.get(clip.assetId);
          label = asset ? asset.name : 'Media';
        } else if (clip.type === 'text') label = clip.params.content || 'Text';
        else if (clip.type === 'solid') label = 'Solid ' + (clip.params.color || '');
        clipEl.textContent = label.substring(0, 20);
        clipEl.onclick = (e) => {
          e.stopPropagation();
          this.selectClip(clip);
        };
        const leftH = document.createElement('div');
        leftH.className = 'clip-handle left';
        const rightH = document.createElement('div');
        rightH.className = 'clip-handle right';
        clipEl.appendChild(leftH);
        clipEl.appendChild(rightH);
        trackEl.appendChild(clipEl);
      });
      container.appendChild(trackEl);
    });
    this.updatePlayhead();
    this.renderRuler();
  }

  renderRuler() {
    const ruler = document.getElementById('ruler');
    ruler.innerHTML = '';
    const maxTime = Math.max(this.project.duration, 60);
    for (let t = 0; t <= maxTime; t += 1) {
      const mark = document.createElement('div');
      mark.style.position = 'absolute';
      mark.style.left = (t * this.zoom) + 'px';
      mark.style.top = '0';
      mark.style.height = '100%';
      mark.style.width = '1px';
      mark.style.background = '#444';
      mark.style.fontSize = '10px';
      mark.style.color = '#aaa';
      mark.style.paddingLeft = '2px';
      mark.textContent = t % 5 === 0 ? t + 's' : '';
      ruler.appendChild(mark);
    }
  }

  renderInspector() {
    const panel = document.getElementById('inspectorContent');
    if (!this.selectedClip) {
      panel.innerHTML = '<div class="placeholder">Select a clip to customize it completely</div>';
      return;
    }
    const clip = this.selectedClip;
    let html = `<div class="prop-group"><h4>Clip Properties</h4>
      <label>Start (s)</label><input type="number" step="0.1" value="${clip.start.toFixed(2)}" id="propStart">
      <label>Duration (s)</label><input type="number" step="0.1" value="${clip.duration.toFixed(2)}" id="propDuration">
      <label>Opacity</label><input type="range" min="0" max="1" step="0.01" value="${clip.opacity || 1}" id="propOpacity">
    </div>`;

    if (clip.type === 'text') {
      html += `<div class="prop-group"><h4>Text</h4>
        <label>Content</label><input type="text" value="${clip.params.content || ''}" id="propTextContent">
        <label>Size</label><input type="number" value="${clip.params.size || 48}" id="propTextSize">
        <label>Color</label><input type="color" value="${clip.params.color || '#ffffff'}" id="propTextColor">
        <label>Font</label><select id="propTextFont">${this.getFontOptions(clip.params.font)}</select>
        <label>X</label><input type="number" value="${clip.params.x || 100}" id="propTextX">
        <label>Y</label><input type="number" value="${clip.params.y || 200}" id="propTextY">
      </div>`;
    } else if (clip.type === 'solid') {
      html += `<div class="prop-group"><h4>Solid Color</h4>
        <label>Color</label><input type="color" value="${clip.params.color || '#ff2e63'}" id="propSolidColor">
      </div>`;
    } else if (clip.type === 'gradient') {
      html += `<div class="prop-group"><h4>Gradient</h4>
        <label>Color 1</label><input type="color" value="${clip.params.color1 || '#00d4ff'}" id="propGrad1">
        <label>Color 2</label><input type="color" value="${clip.params.color2 || '#ff2e63'}" id="propGrad2">
      </div>`;
    }

    html += `<div class="prop-group"><h4>Effects <div class="tool-btn small" id="btnAddEffect" style="float:right; margin-top:-4px;">+ Add</div></h4>`;
    clip.effects.forEach((fx, i) => {
      html += this.renderEffectConfig(fx, i);
    });
    html += '</div>';

    panel.innerHTML = html;

    const bind = (id, prop, isParam = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = () => {
        const val = el.type === 'number' || el.type === 'range' ? parseFloat(el.value) : el.value;
        if (isParam) clip.params[prop] = val;
        else clip[prop] = val;
        this.render();
        this.renderTimeline();
      };
    };
    bind('propStart', 'start');
    bind('propDuration', 'duration');
    bind('propOpacity', 'opacity');
    if (clip.type === 'text') {
      bind('propTextContent', 'content', true);
      bind('propTextSize', 'size', true);
      bind('propTextColor', 'color', true);
      bind('propTextFont', 'font', true);
      bind('propTextX', 'x', true);
      bind('propTextY', 'y', true);
    }
    if (clip.type === 'solid') bind('propSolidColor', 'color', true);
    if (clip.type === 'gradient') {
      bind('propGrad1', 'color1', true);
      bind('propGrad2', 'color2', true);
    }

    const addBtn = document.getElementById('btnAddEffect');
    if (addBtn) addBtn.onclick = () => this.showAddEffectMenu();
  }

  getFontOptions(current) {
    let opts = `<option value="Arial" ${current==='Arial'?'selected':''}>Arial</option>
      <option value="Georgia" ${current==='Georgia'?'selected':''}>Georgia</option>
      <option value="Impact" ${current==='Impact'?'selected':''}>Impact</option>
      <option value="Courier New" ${current==='Courier New'?'selected':''}>Courier</option>`;
    for (const name of this.fonts.keys()) {
      opts += `<option value="${name}" ${current===name?'selected':''}>${name}</option>`;
    }
    return opts;
  }

  renderEffectConfig(fx, index) {
    let html = `<div class="effect-config">
      <strong>${fx.type}</strong> <span onclick="editor.removeEffect(${index})" style="float:right; cursor:pointer; color:var(--accent2);">×</span>
      <label><input type="checkbox" ${fx.enabled?'checked':''} onchange="editor.toggleEffect(${index}, this.checked)"> Enabled</label>
    `;
    const params = fx.params || {};
    if (fx.type === 'brightness' || fx.type === 'contrast' || fx.type === 'saturation') {
      html += `<label>Value</label><input type="range" min="0" max="3" step="0.05" value="${params.value || 1}" oninput="editor.updateEffectParam(${index}, 'value', this.value)">`;
    }
    if (fx.type === 'blur') {
      html += `<label>Radius</label><input type="range" min="0" max="30" value="${params.radius || 0}" oninput="editor.updateEffectParam(${index}, 'radius', this.value)">`;
    }
    if (fx.type === 'glitch') {
      html += `<label>Intensity</label><input type="range" min="0" max="1" step="0.05" value="${params.intensity || 0.5}" oninput="editor.updateEffectParam(${index}, 'intensity', this.value)">`;
    }
    if (fx.type === 'pixelate') {
      html += `<label>Size</label><input type="range" min="2" max="40" value="${params.size || 8}" oninput="editor.updateEffectParam(${index}, 'size', this.value)">`;
    }
    html += `</div>`;
    return html;
  }

  updateEffectParam(index, key, value) {
    if (!this.selectedClip) return;
    const fx = this.selectedClip.effects[index];
    if (!fx.params) fx.params = {};
    fx.params[key] = parseFloat(value);
    this.render();
  }

  toggleEffect(index, enabled) {
    if (this.selectedClip) this.selectedClip.effects[index].enabled = enabled;
    this.render();
  }

  removeEffect(index) {
    if (this.selectedClip) {
      this.selectedClip.effects.splice(index, 1);
      this.renderInspector();
      this.render();
    }
  }

  showAddEffectMenu() {
    const types = ['brightness', 'contrast', 'saturation', 'blur', 'glitch', 'pixelate', 'vhs', 'invert'];
    const choice = prompt('Effect type: ' + types.join(', '));
    if (choice && types.includes(choice)) this.addEffect(choice);
  }

  addEffect(type) {
    if (!this.selectedClip) return;
    this.selectedClip.effects.push({
      type,
      params: this.getDefaultParams(type),
      enabled: true
    });
    this.renderInspector();
    this.updateStatus(`Added ${type}`);
  }

  getDefaultParams(type) {
    return {
      brightness: { value: 1.2 },
      contrast: { value: 1.2 },
      saturation: { value: 1 },
      blur: { radius: 4 },
      glitch: { intensity: 0.5 },
      pixelate: { size: 10 },
      vhs: { noise: 0.3 },
      invert: {}
    }[type] || {};
  }

  showCrazyPresets() {
    if (!this.selectedClip) {
      alert(this.lang === 'en' ? 'Select a clip first' : 'Selecciona un clip primero');
      return;
    }
    const presets = {
      cyberpunk: [{type:'glitch', params:{intensity:0.8}}, {type:'vhs'}],
      matrix: [{type:'glitch', params:{intensity:0.4}}],
      explosion: [{type:'brightness', params:{value:2}}, {type:'glitch', params:{intensity:0.9}}],
      retro: [{type:'vhs'}, {type:'pixelate', params:{size:14}}],
      psychedelic: [{type:'glitch', params:{intensity:1}}, {type:'blur', params:{radius:2}}]
    };
    const choice = prompt('Preset: cyberpunk, matrix, explosion, retro, psychedelic');
    if (presets[choice]) {
      this.selectedClip.effects.push(...presets[choice].map(e => ({...e, enabled:true})));
      this.renderInspector();
      this.updateStatus('Preset applied');
    }
  }

  splitAtPlayhead() {
    if (!this.selectedClip) return;
    const clip = this.selectedClip;
    const local = this.currentTime - clip.start;
    if (local <= 0.1 || local >= clip.duration - 0.1) return;
    const newClip = JSON.parse(JSON.stringify(clip));
    newClip.id = 'clip-' + Date.now();
    newClip.start = this.currentTime;
    newClip.duration = clip.duration - local;
    newClip.inPoint = (clip.inPoint || 0) + local;
    clip.duration = local;
    const track = this.project.tracks.find(t => t.clips.includes(clip));
    track.clips.push(newClip);
    this.renderTimeline();
    this.updateStatus('Split clip');
  }

  deleteSelected() {
    if (!this.selectedClip) return;
    for (const track of this.project.tracks) {
      const idx = track.clips.indexOf(this.selectedClip);
      if (idx >= 0) {
        track.clips.splice(idx, 1);
        this.selectedClip = null;
        this.renderTimeline();
        this.renderInspector();
        this.render();
        return;
      }
    }
  }

  addTrack() {
    const id = 'track-' + Date.now();
    this.project.tracks.push({ id, type: 'video', name: 'New Track', clips: [] });
    this.renderTimeline();
  }

  playLoop() {
    if (!this.playing) return;
    this.currentTime += 1 / 30;
    if (this.currentTime > this.project.duration) this.currentTime = 0;
    this.render();
    this.updatePlayhead();
    requestAnimationFrame(() => this.playLoop());
  }

  render() {
    const canvas = document.getElementById('previewCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = this.project.width;
    canvas.height = this.project.height;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const track of [...this.project.tracks].reverse()) {
      for (const clip of track.clips) {
        if (this.currentTime >= clip.start && this.currentTime < clip.start + clip.duration) {
          this.drawClip(ctx, clip, this.currentTime - clip.start);
        }
      }
    }
  }

  drawClip(ctx, clip, localTime) {
    ctx.save();
    ctx.globalAlpha = clip.opacity || 1;

    let filter = '';
    for (const fx of clip.effects) {
      if (!fx.enabled) continue;
      if (fx.type === 'brightness') filter += `brightness(${fx.params.value || 1}) `;
      if (fx.type === 'contrast') filter += `contrast(${fx.params.value || 1}) `;
      if (fx.type === 'blur') filter += `blur(${fx.params.radius || 0}px) `;
      if (fx.type === 'saturation') filter += `saturate(${fx.params.value || 1}) `;
      if (fx.type === 'invert') filter += `invert(1) `;
    }
    ctx.filter = filter.trim() || 'none';

    if (clip.type === 'solid') {
      ctx.fillStyle = clip.params.color || '#333';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else if (clip.type === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, ctx.canvas.width, ctx.canvas.height);
      grad.addColorStop(0, clip.params.color1 || '#00d4ff');
      grad.addColorStop(1, clip.params.color2 || '#ff2e63');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else if (clip.type === 'text') {
      ctx.fillStyle = clip.params.color || '#fff';
      ctx.font = `${clip.params.size || 48}px ${clip.params.font || 'Arial'}`;
      ctx.fillText(clip.params.content || 'Text', clip.params.x || 100, clip.params.y || 200);
    } else if (clip.assetId) {
      const asset = this.assets.get(clip.assetId);
      if (asset && (asset.type === 'image' || asset.type === 'video')) {
        const img = new Image();
        img.src = asset.url;
        if (img.complete && img.naturalWidth) {
          ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
        } else {
          img.onload = () => this.render();
          ctx.fillStyle = '#222';
          ctx.fillRect(50, 50, 200, 80);
          ctx.fillStyle = '#fff';
          ctx.font = '16px Arial';
          ctx.fillText(asset.name, 60, 95);
        }
      }
    }

    for (const fx of clip.effects) {
      if (fx.type === 'glitch' && fx.enabled && Math.random() < (fx.params.intensity || 0.3)) {
        ctx.fillStyle = `rgba(${Math.random()*255|0},${Math.random()*255|0},${Math.random()*255|0},0.35)`;
        ctx.fillRect(Math.random() * ctx.canvas.width, Math.random() * ctx.canvas.height * 0.3, 120, 4);
      }
    }

    ctx.restore();
  }

  async saveV4E() {
    if (!window.JSZip) { alert('JSZip not ready'); return; }
    const zip = new JSZip();
    const manifest = {
      format: "v4e",
      version: "1.1",
      name: this.project.name,
      created: new Date().toISOString(),
      resolution: { width: this.project.width, height: this.project.height },
      fps: this.project.fps,
      duration: this.project.duration
    };
    zip.file("manifest.json", JSON.stringify(manifest, null, 2));
    zip.file("project.json", JSON.stringify(this.project, null, 2));

    const assetsFolder = zip.folder("assets");
    for (const [id, asset] of this.assets) {
      if (asset.file) {
        assetsFolder.file(id + '.' + (asset.name.split('.').pop() || 'bin'), asset.file);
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
    if (!file || !window.JSZip) return;
    const zip = await JSZip.loadAsync(file);
    const projectJson = await zip.file("project.json").async("string");
    this.project = JSON.parse(projectJson);
    this.updateStatus('Loaded .v4e (re-import media for full preview if needed)');
    this.renderTimeline();
    this.renderInspector();
  }

  updateStatus(msg) {
    document.getElementById('status').textContent = msg;
  }

  updateUI() {
    this.renderTimeline();
    this.render();
  }
}

let editor;
window.addEventListener('DOMContentLoaded', () => {
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  script.onload = () => {
    editor = new V4EEditor();
    window.editor = editor;
  };
  document.head.appendChild(script);
});
