// V4E Professional Video Editor v6
// No JS prompts, auto tracks for non-overlap, background special rules,
// Zoom/Scroll as optional effects, drag in preview for position & zoom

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
    this.previewDrag = null;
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
      duration: 10,
      tracks: [
        { id: 'bg', type: 'background', name: 'Background', clips: [] }
      ]
    };
  }

  getTranslations() {
    return {
      en: {
        new: "New", open: "Open", save: "Save", import: "Import", crazy: "Presets",
        library: "Library", inspector: "Inspector",
        solid: "Solid Color", text: "Text", gradient: "Gradient", font: "Import Font",
        addEffect: "Add Effect", selectClip: "Select a clip to edit",
        durationAuto: "Duration adjusted"
      },
      es: {
        new: "Nuevo", open: "Abrir", save: "Guardar", import: "Importar", crazy: "Presets",
        library: "Biblioteca", inspector: "Inspector",
        solid: "Color Solido", text: "Texto", gradient: "Degradado", font: "Importar Fuente",
        addEffect: "Anadir Efecto", selectClip: "Selecciona un clip para editar",
        durationAuto: "Duracion ajustada"
      }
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
        this.renderInspector();
      };
    });
  }

  updateLabels() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (this.translations[this.lang][key]) el.textContent = this.t(key);
    });
    const libHeader = document.querySelector('.left-panel .panel-header');
    if (libHeader) libHeader.textContent = this.t('library');
    const inspHeader = document.querySelector('.right-panel .panel-header');
    if (inspHeader) inspHeader.textContent = this.t('inspector');
  }

  setupEventListeners() {
    document.getElementById('btnNew').onclick = () => this.newProject();
    document.getElementById('btnOpen').onclick = () => document.getElementById('fileOpen').click();
    document.getElementById('fileOpen').onchange = (e) => this.loadV4E(e.target.files[0]);
    document.getElementById('btnSave').onclick = () => this.saveV4E();
    document.getElementById('btnImport').onclick = () => document.getElementById('fileImport').click();
    document.getElementById('fileImport').onchange = (e) => this.importMedia(e.target.files);
    document.getElementById('btnPlay').onclick = () => this.togglePlay();
    document.getElementById('btnCrazy').onclick = () => this.showCrazyPresetsMenu();
    document.getElementById('btnAddSolid').onclick = () => this.addGeneratorClip('solid');
    document.getElementById('btnAddText').onclick = () => this.addGeneratorClip('text');
    document.getElementById('btnAddGradient').onclick = () => this.addGeneratorClip('gradient');
    document.getElementById('btnImportFont').onclick = () => document.getElementById('fileFont').click();
    document.getElementById('fileFont').onchange = (e) => this.importFont(e.target.files[0]);
    document.getElementById('btnSplit').onclick = () => this.splitAtPlayhead();
    document.getElementById('btnDelete').onclick = () => this.deleteSelected();

    const zoomTrack = document.getElementById('zoomTrack');
    if (zoomTrack) {
      zoomTrack.onclick = (e) => {
        const rect = zoomTrack.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this.zoom = 20 + pct * 130;
        const fill = document.getElementById('zoomFill');
        const thumb = document.getElementById('zoomThumb');
        if (fill) fill.style.width = (pct * 100) + '%';
        if (thumb) thumb.style.left = (pct * 100) + '%';
        this.renderTimeline();
      };
    }

    const seekTrack = document.getElementById('seekTrack');
    if (seekTrack) {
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
    }

    const timeline = document.getElementById('timeline');
    timeline.addEventListener('mousedown', (e) => this.onTimelineMouseDown(e));
    timeline.addEventListener('mousemove', (e) => this.onTimelineMouseMove(e));
    timeline.addEventListener('mouseup', () => this.onTimelineMouseUp());
    timeline.addEventListener('mouseleave', () => this.onTimelineMouseUp());
    document.getElementById('ruler').addEventListener('click', (e) => this.seekFromEvent(e));

    const canvas = document.getElementById('previewCanvas');
    canvas.addEventListener('mousedown', (e) => this.onPreviewMouseDown(e));
    canvas.addEventListener('mousemove', (e) => this.onPreviewMouseMove(e));
    canvas.addEventListener('mouseup', () => this.onPreviewMouseUp());
    canvas.addEventListener('wheel', (e) => this.onPreviewWheel(e));
  }

  getBackgroundTrack() {
    let bg = this.project.tracks.find(t => t.type === 'background');
    if (!bg) {
      bg = { id: 'bg', type: 'background', name: 'Background', clips: [] };
      this.project.tracks.unshift(bg);
    }
    return bg;
  }

  ensureFreeTrackForClip(clip, start, duration, isBackground) {
    if (isBackground) {
      const bg = this.getBackgroundTrack();
      for (const c of bg.clips) {
        if (c === clip) continue;
        if (!(start + duration <= c.start || start >= c.start + c.duration)) {
          return null;
        }
      }
      return bg;
    }
    for (const track of this.project.tracks) {
      if (track.type === 'background') continue;
      let free = true;
      for (const c of track.clips) {
        if (c === clip) continue;
        if (!(start + duration <= c.start || start >= c.start + c.duration)) {
          free = false;
          break;
        }
      }
      if (free) return track;
    }
    const id = 't-' + Date.now();
    const newTrack = { id, type: 'sticker', name: 'Sticker ' + (this.project.tracks.length), clips: [] };
    this.project.tracks.push(newTrack);
    return newTrack;
  }

  updateProjectDuration() {
    let maxEnd = 2;
    const bg = this.getBackgroundTrack();
    for (const clip of bg.clips) {
      maxEnd = Math.max(maxEnd, clip.start + clip.duration);
    }
    this.project.duration = Math.ceil(maxEnd);
    this.updatePlayhead();
  }

  newProject() {
    this.showConfirm(this.lang === 'en' ? 'Create new project?' : 'Crear nuevo proyecto?', () => {
      this.project = this.createNewProject();
      this.assets.clear();
      this.fonts.clear();
      this.selectedClip = null;
      this.currentTime = 0;
      this.renderTimeline();
      this.renderInspector();
      this.updateStatus('New project created');
    });
  }

  importMedia(files) {
    for (const file of files) {
      const id = 'asset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      const url = URL.createObjectURL(file);
      let type = 'image';
      if (file.type.startsWith('video')) type = 'video';
      else if (file.type.startsWith('audio')) type = 'audio';
      else if (file.name.match(/\.(ttf|otf|woff2?)$/i)) type = 'font';
      this.assets.set(id, { file, url, type, name: file.name, duration: type === 'video' || type === 'audio' ? 8 : 5 });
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
    div.ondragstart = (e) => e.dataTransfer.setData('assetId', id);
    bin.appendChild(div);
  }

  addGeneratorClip(type) {
    const isBg = (type === 'solid' || type === 'gradient');
    const duration = 4;
    const start = this.currentTime;
    const track = this.ensureFreeTrackForClip(null, start, duration, isBg);
    if (!track) {
      this.updateStatus(this.lang === 'en' ? 'Cannot overlap background' : 'No se puede superponer el fondo');
      return;
    }
    const clip = {
      id: 'clip-' + Date.now(),
      type,
      start,
      duration,
      effects: [],
      opacity: 1,
      pos: { x: 0, y: 0, scale: 1 },
      params: this.getGeneratorParams(type),
      triggers: []
    };
    track.clips.push(clip);
    this.updateProjectDuration();
    this.selectClip(clip);
    this.renderTimeline();
  }

  getGeneratorParams(type) {
    if (type === 'solid') return { color: '#1a1a2e' };
    if (type === 'text') return { content: this.lang === 'es' ? 'Hola V4E' : 'Hello V4E', size: 72, color: '#ffffff', font: 'Arial' };
    if (type === 'gradient') return { color1: '#00e5ff', color2: '#ff3d71' };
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
        if (x >= clipLeft && x <= clipRight && Math.abs(e.clientY - e.currentTarget.getBoundingClientRect().top - 40) < 70) {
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
      const newStart = Math.max(0, this.dragStartTime + delta);
      const track = this.project.tracks.find(t => t.clips.includes(this.dragClip));
      const isBg = track && track.type === 'background';
      const freeTrack = this.ensureFreeTrackForClip(this.dragClip, newStart, this.dragClip.duration, isBg);
      if (freeTrack) {
        if (freeTrack !== track) {
          track.clips = track.clips.filter(c => c !== this.dragClip);
          freeTrack.clips.push(this.dragClip);
        }
        this.dragClip.start = newStart;
        this.updateProjectDuration();
        this.renderTimeline();
        this.render();
      }
    } else if (this.isDraggingPlayhead) {
      this.seekFromEvent(e);
    }
  }

  onTimelineMouseUp() {
    this.dragClip = null;
    this.isDraggingPlayhead = false;
  }

  onPreviewMouseDown(e) {
    if (!this.selectedClip) return;
    this.previewDrag = {
      startX: e.clientX,
      startY: e.clientY,
      origX: this.selectedClip.pos.x || 0,
      origY: this.selectedClip.pos.y || 0
    };
  }

  onPreviewMouseMove(e) {
    if (!this.previewDrag || !this.selectedClip) return;
    const dx = e.clientX - this.previewDrag.startX;
    const dy = e.clientY - this.previewDrag.startY;
    this.selectedClip.pos.x = this.previewDrag.origX + dx;
    this.selectedClip.pos.y = this.previewDrag.origY + dy;
    this.render();
  }

  onPreviewMouseUp() {
    this.previewDrag = null;
  }

  onPreviewWheel(e) {
    if (!this.selectedClip) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    this.selectedClip.pos.scale = Math.max(0.2, Math.min(3, (this.selectedClip.pos.scale || 1) + delta));
    this.render();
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
    if (playhead) {
      playhead.style.left = (this.currentTime * this.zoom) + 'px';
      playhead.style.height = '100%';
    }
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

      const header = document.createElement('div');
      header.style.cssText = 'position:absolute; left:4px; top:2px; display:flex; gap:4px; align-items:center; z-index:10;';
      const nameSpan = document.createElement('span');
      nameSpan.style.cssText = 'font-size:10px; color:#aaa; cursor:pointer;';
      nameSpan.textContent = track.name;
      nameSpan.onclick = (e) => {
        e.stopPropagation();
        this.showRenameMenu(track);
      };
      header.appendChild(nameSpan);

      const delBtn = document.createElement('div');
      delBtn.textContent = 'x';
      delBtn.style.cssText = 'font-size:10px; color:#ff3d71; cursor:pointer; padding:0 4px;';
      delBtn.onclick = (e) => {
        e.stopPropagation();
        this.deleteTrack(track);
      };
      header.appendChild(delBtn);
      trackEl.appendChild(header);

      track.clips.forEach(clip => {
        const clipEl = document.createElement('div');
        clipEl.className = 'clip' + (this.selectedClip === clip ? ' selected' : '');
        clipEl.style.left = (clip.start * this.zoom) + 'px';
        clipEl.style.width = Math.max(24, clip.duration * this.zoom) + 'px';
        let clabel = clip.type || 'Clip';
        if (clip.assetId) {
          const asset = this.assets.get(clip.assetId);
          clabel = asset ? asset.name : 'Media';
        } else if (clip.type === 'text') clabel = clip.params.content || 'Text';
        else if (clip.type === 'solid') clabel = 'Solid';
        clipEl.textContent = clabel.substring(0, 16);
        clipEl.onclick = (e) => {
          e.stopPropagation();
          this.selectClip(clip);
        };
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
    const maxTime = Math.max(this.project.duration, 30);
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
      panel.innerHTML = `<div class="placeholder">${this.t('selectClip')}</div>`;
      return;
    }
    const clip = this.selectedClip;
    if (!clip.pos) clip.pos = { x: 0, y: 0, scale: 1 };

    let html = `<div class="prop-group"><h4>Clip</h4>
      <label>Start (s)</label><input type="number" step="0.1" value="${clip.start.toFixed(2)}" id="propStart">
      <label>Duration (s)</label><input type="number" step="0.1" value="${clip.duration.toFixed(2)}" id="propDuration">
      <label>Opacity</label><input type="range" min="0" max="1" step="0.01" value="${clip.opacity || 1}" id="propOpacity">
      <label>Position X</label><input type="number" value="${clip.pos.x || 0}" id="propPosX">
      <label>Position Y</label><input type="number" value="${clip.pos.y || 0}" id="propPosY">
      <label>Scale</label><input type="range" min="0.2" max="3" step="0.05" value="${clip.pos.scale || 1}" id="propScale">
    </div>`;

    if (clip.type === 'text') {
      html += `<div class="prop-group"><h4>${this.t('text')}</h4>
        <label>Content</label><input type="text" value="${clip.params.content || ''}" id="propTextContent">
        <label>Size</label><input type="number" value="${clip.params.size || 48}" id="propTextSize">
        <label>Color</label><input type="color" value="${clip.params.color || '#ffffff'}" id="propTextColor">
        <label>Font</label><select id="propTextFont">${this.getFontOptions(clip.params.font)}</select>
      </div>`;
    } else if (clip.type === 'solid') {
      html += `<div class="prop-group"><h4>${this.t('solid')}</h4>
        <label>Color</label><input type="color" value="${clip.params.color || '#1a1a2e'}" id="propSolidColor">
      </div>`;
    } else if (clip.type === 'gradient') {
      html += `<div class="prop-group"><h4>${this.t('gradient')}</h4>
        <label>Color 1</label><input type="color" value="${clip.params.color1 || '#00e5ff'}" id="propGrad1">
        <label>Color 2</label><input type="color" value="${clip.params.color2 || '#ff3d71'}" id="propGrad2">
      </div>`;
    }

    html += `<div class="prop-group"><h4>${this.t('effects')} <div class="tool-btn small" id="btnAddEffect" style="float:right; margin-top:-4px;">+ ${this.t('addEffect')}</div></h4>`;
    clip.effects.forEach((fx, i) => {
      html += this.renderEffectConfig(fx, i);
    });
    html += '</div>';

    panel.innerHTML = html;

    const bind = (id, prop, isParam = false, isPos = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = () => {
        const val = el.type === 'number' || el.type === 'range' ? parseFloat(el.value) : el.value;
        if (isPos) clip.pos[prop] = val;
        else if (isParam) clip.params[prop] = val;
        else clip[prop] = val;
        if (prop === 'start' || prop === 'duration') this.updateProjectDuration();
        this.render();
        this.renderTimeline();
      };
    };
    bind('propStart', 'start');
    bind('propDuration', 'duration');
    bind('propOpacity', 'opacity');
    bind('propPosX', 'x', false, true);
    bind('propPosY', 'y', false, true);
    bind('propScale', 'scale', false, true);
    if (clip.type === 'text') {
      bind('propTextContent', 'content', true);
      bind('propTextSize', 'size', true);
      bind('propTextColor', 'color', true);
      bind('propTextFont', 'font', true);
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
      <strong>${fx.type}</strong> <span onclick="editor.removeEffect(${index})" style="float:right; cursor:pointer; color:var(--accent2);">x</span>
      <label><input type="checkbox" ${fx.enabled?'checked':''} onchange="editor.toggleEffect(${index}, this.checked)"> Enabled</label>
    `;
    const params = fx.params || {};
    if (['brightness','contrast','saturation'].includes(fx.type)) {
      html += `<label>Value</label><input type="range" min="0" max="3" step="0.05" value="${params.value || 1}" oninput="editor.updateEffectParam(${index}, 'value', this.value)">`;
    }
    if (fx.type === 'blur') {
      html += `<label>Radius</label><input type="range" min="0" max="40" value="${params.radius || 0}" oninput="editor.updateEffectParam(${index}, 'radius', this.value)">`;
    }
    if (fx.type === 'glitch') {
      html += `<label>Intensity</label><input type="range" min="0" max="1" step="0.05" value="${params.intensity || 0.5}" oninput="editor.updateEffectParam(${index}, 'intensity', this.value)">`;
    }
    if (fx.type === 'pixelate') {
      html += `<label>Size</label><input type="range" min="2" max="40" value="${params.size || 8}" oninput="editor.updateEffectParam(${index}, 'size', this.value)">`;
    }
    if (fx.type === 'zoom') {
      html += `<label>Start</label><input type="range" min="0.2" max="3" step="0.05" value="${params.start || 1}" oninput="editor.updateEffectParam(${index}, 'start', this.value)">
               <label>End</label><input type="range" min="0.2" max="3" step="0.05" value="${params.end || 1.5}" oninput="editor.updateEffectParam(${index}, 'end', this.value)">`;
    }
    if (fx.type === 'scroll') {
      html += `<label>Start X</label><input type="range" min="-600" max="600" value="${params.xStart || 0}" oninput="editor.updateEffectParam(${index}, 'xStart', this.value)">
               <label>End X</label><input type="range" min="-600" max="600" value="${params.xEnd || 100}" oninput="editor.updateEffectParam(${index}, 'xEnd', this.value)">`;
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
    const effects = [
      {id:'brightness', name: this.lang==='es'?'Brillo':'Brightness'},
      {id:'contrast', name: this.lang==='es'?'Contraste':'Contrast'},
      {id:'saturation', name: this.lang==='es'?'Saturacion':'Saturation'},
      {id:'blur', name: this.lang==='es'?'Desenfoque':'Blur'},
      {id:'glitch', name: 'Glitch'},
      {id:'pixelate', name: this.lang==='es'?'Pixelar':'Pixelate'},
      {id:'zoom', name: 'Zoom'},
      {id:'scroll', name: 'Scroll'},
      {id:'vhs', name: 'VHS'},
      {id:'invert', name: this.lang==='es'?'Invertir':'Invert'}
    ];
    this.showCustomMenu(this.t('addEffect'), effects, (id) => this.addEffect(id));
  }

  showCrazyPresetsMenu() {
    if (!this.selectedClip) {
      this.updateStatus(this.lang === 'en' ? 'Select a clip first' : 'Selecciona un clip primero');
      return;
    }
    const presets = [
      {id:'cyberpunk', name:'Cyberpunk Glitch'},
      {id:'explosion', name:'Color Explosion'},
      {id:'retro', name:'Retro VHS'},
      {id:'zoom', name:'Zoom Animation'},
      {id:'scroll', name:'Scroll Animation'}
    ];
    this.showCustomMenu(this.t('crazy'), presets, (id) => this.applyPreset(id));
  }

  showRenameMenu(track) {
    const items = [
      {id:'rename', name: this.lang === 'es' ? 'Cambiar nombre' : 'Rename'},
      {id:'cancel', name: this.lang === 'es' ? 'Cancelar' : 'Cancel'}
    ];
    this.showCustomMenu(track.name, items, (id) => {
      if (id === 'rename') {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = track.name;
        input.style.cssText = 'width:100%; padding:6px; margin:8px 0; background:#0e0e14; color:#fff; border:1px solid #25252c; border-radius:6px;';
        const menu = document.getElementById('customMenu');
        if (menu) {
          menu.appendChild(input);
          const ok = document.createElement('div');
          ok.className = 'tool-btn primary';
          ok.style.width = '100%';
          ok.textContent = 'OK';
          ok.onclick = () => {
            if (input.value) track.name = input.value;
            menu.remove();
            this.renderTimeline();
          };
          menu.appendChild(ok);
        }
      }
    });
  }

  showConfirm(message, onYes) {
    const items = [
      {id:'yes', name: this.lang === 'es' ? 'Si' : 'Yes'},
      {id:'no', name: this.lang === 'es' ? 'No' : 'No'}
    ];
    this.showCustomMenu(message, items, (id) => {
      if (id === 'yes') onYes();
    });
  }

  showCustomMenu(title, items, onSelect) {
    const existing = document.getElementById('customMenu');
    if (existing) existing.remove();

    const menu = document.createElement('div');
    menu.id = 'customMenu';
    menu.style.cssText = `
      position:fixed; top:50%; left:50%; transform:translate(-50%,-50%);
      background:#141418; border:1px solid #25252c; border-radius:12px;
      padding:16px; z-index:1000; min-width:240px; box-shadow:0 10px 40px rgba(0,0,0,0.6);
    `;
    menu.innerHTML = `<div style="font-weight:600; margin-bottom:12px; color:#00e5ff;">${title}</div>`;
    items.forEach(item => {
      const btn = document.createElement('div');
      btn.className = 'tool-btn';
      btn.style.cssText = 'width:100%; margin:4px 0; text-align:left;';
      btn.textContent = item.name;
      btn.onclick = () => {
        onSelect(item.id);
        if (item.id !== 'rename') menu.remove();
      };
      menu.appendChild(btn);
    });
    document.body.appendChild(menu);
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
      brightness: { value: 1.3 },
      contrast: { value: 1.3 },
      saturation: { value: 1.5 },
      blur: { radius: 6 },
      glitch: { intensity: 0.6 },
      pixelate: { size: 10 },
      zoom: { start: 1, end: 1.6 },
      scroll: { xStart: -120, xEnd: 120, yStart: 0, yEnd: 0 },
      vhs: {},
      invert: {}
    }[type] || {};
  }

  applyPreset(id) {
    if (!this.selectedClip) return;
    if (id === 'zoom') this.addEffect('zoom');
    if (id === 'scroll') this.addEffect('scroll');
    const presets = {
      cyberpunk: ['glitch', 'vhs'],
      explosion: ['brightness', 'glitch'],
      retro: ['vhs', 'pixelate']
    };
    if (presets[id]) {
      presets[id].forEach(t => this.addEffect(t));
    }
    this.renderInspector();
    this.render();
  }

  splitAtPlayhead() {
    if (!this.selectedClip) return;
    const clip = this.selectedClip;
    const local = this.currentTime - clip.start;
    if (local <= 0.2 || local >= clip.duration - 0.2) return;
    const newClip = JSON.parse(JSON.stringify(clip));
    newClip.id = 'clip-' + Date.now();
    newClip.start = this.currentTime;
    newClip.duration = clip.duration - local;
    clip.duration = local;
    const track = this.project.tracks.find(t => t.clips.includes(clip));
    track.clips.push(newClip);
    this.updateProjectDuration();
    this.renderTimeline();
  }

  deleteSelected() {
    if (!this.selectedClip) return;
    for (const track of this.project.tracks) {
      const idx = track.clips.indexOf(this.selectedClip);
      if (idx >= 0) {
        track.clips.splice(idx, 1);
        this.selectedClip = null;
        this.updateProjectDuration();
        this.renderTimeline();
        this.renderInspector();
        this.render();
        return;
      }
    }
  }

  deleteTrack(track) {
    if (track.type === 'background') {
      this.updateStatus('Cannot delete background track');
      return;
    }
    const idx = this.project.tracks.indexOf(track);
    if (idx >= 0) {
      this.project.tracks.splice(idx, 1);
      this.renderTimeline();
      this.render();
    }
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

    const ordered = [...this.project.tracks].sort((a, b) => {
      if (a.type === 'background') return -1;
      if (b.type === 'background') return 1;
      return 0;
    });

    for (const track of ordered) {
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

    const pos = clip.pos || { x: 0, y: 0, scale: 1 };
    let scale = pos.scale || 1;
    let tx = pos.x || 0;
    let ty = pos.y || 0;

    for (const fx of clip.effects) {
      if (!fx.enabled) continue;
      const t = clip.duration > 0 ? Math.min(1, localTime / clip.duration) : 0;
      if (fx.type === 'zoom') {
        scale *= (fx.params.start || 1) + ((fx.params.end || 1) - (fx.params.start || 1)) * t;
      }
      if (fx.type === 'scroll') {
        tx += (fx.params.xStart || 0) + ((fx.params.xEnd || 0) - (fx.params.xStart || 0)) * t;
        ty += (fx.params.yStart || 0) + ((fx.params.yEnd || 0) - (fx.params.yStart || 0)) * t;
      }
    }

    ctx.translate(ctx.canvas.width / 2 + tx, ctx.canvas.height / 2 + ty);
    ctx.scale(scale, scale);
    ctx.translate(-ctx.canvas.width / 2, -ctx.canvas.height / 2);

    let filter = '';
    let pixelSize = 0;
    for (const fx of clip.effects) {
      if (!fx.enabled) continue;
      if (fx.type === 'brightness') filter += `brightness(${fx.params.value || 1}) `;
      if (fx.type === 'contrast') filter += `contrast(${fx.params.value || 1}) `;
      if (fx.type === 'blur') filter += `blur(${fx.params.radius || 0}px) `;
      if (fx.type === 'saturation') filter += `saturate(${fx.params.value || 1}) `;
      if (fx.type === 'invert') filter += `invert(1) `;
      if (fx.type === 'pixelate') pixelSize = fx.params.size || 8;
    }
    ctx.filter = filter.trim() || 'none';

    if (clip.type === 'solid') {
      ctx.fillStyle = clip.params.color || '#1a1a2e';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else if (clip.type === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, ctx.canvas.width, ctx.canvas.height);
      grad.addColorStop(0, clip.params.color1 || '#00e5ff');
      grad.addColorStop(1, clip.params.color2 || '#ff3d71');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else if (clip.type === 'text') {
      ctx.fillStyle = clip.params.color || '#fff';
      ctx.font = `${clip.params.size || 48}px ${clip.params.font || 'Arial'}`;
      ctx.textAlign = 'center';
      ctx.fillText(clip.params.content || 'Text', ctx.canvas.width / 2, ctx.canvas.height / 2);
    } else if (clip.assetId) {
      const asset = this.assets.get(clip.assetId);
      if (asset && (asset.type === 'image' || asset.type === 'video')) {
        const img = new Image();
        img.src = asset.url;
        if (img.complete && img.naturalWidth) {
          if (pixelSize > 1) {
            const w = ctx.canvas.width;
            const h = ctx.canvas.height;
            const temp = document.createElement('canvas');
            temp.width = Math.max(1, Math.floor(w / pixelSize));
            temp.height = Math.max(1, Math.floor(h / pixelSize));
            const tctx = temp.getContext('2d');
            tctx.imageSmoothingEnabled = false;
            tctx.drawImage(img, 0, 0, temp.width, temp.height);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(temp, 0, 0, w, h);
            ctx.imageSmoothingEnabled = true;
          } else {
            ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
          }
        } else {
          img.onload = () => this.render();
        }
      }
    }

    for (const fx of clip.effects) {
      if (fx.type === 'glitch' && fx.enabled && Math.random() < (fx.params.intensity || 0.4)) {
        ctx.fillStyle = `rgba(${Math.random()*255|0},${Math.random()*255|0},${Math.random()*255|0},0.35)`;
        ctx.fillRect(Math.random() * ctx.canvas.width, Math.random() * ctx.canvas.height * 0.4, 140, 5);
      }
    }

    ctx.restore();
  }

  async saveV4E() {
    if (!window.JSZip) { this.updateStatus('JSZip not ready'); return; }
    const zip = new JSZip();
    const manifest = {
      format: "v4e",
      version: "1.5",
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
    this.updateProjectDuration();
    this.updateStatus('Loaded .v4e');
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
