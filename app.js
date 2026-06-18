// OrbitSynesthesia App Controller
document.addEventListener('DOMContentLoaded', () => {
  // Inline SVG Templates for Dynamic Updates
  const playIconSvg = `<svg id="play-icon-svg" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;
  const pauseIconSvg = `<svg id="play-icon-svg" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>`;
  
  const recordIconSvg = `<svg id="record-icon-svg" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg>`;
  const stopIconSvg = `<svg id="record-icon-svg" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/></svg>`;
  
  const chevronLeftSvg = `<svg id="toggle-icon-svg" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
  const chevronRightSvg = `<svg id="toggle-icon-svg" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
  
  const infoIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  const successIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
  const errorIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;

  let visualizer = null;
  
  try {
    visualizer = new AudioVisualizer();
    visualizer.initThree();
  } catch (err) {
    console.error('Visualizer initialization failed:', err);
    alert('WebGL or Audio initialization failed. Make sure hardware acceleration is enabled in browser settings.');
    return;
  }

  // HTML Element References
  const sourceSelect = document.getElementById('audio-source-select');
  const fileUploadZone = document.getElementById('file-upload-zone');
  const fileInput = document.getElementById('audio-file-input');
  const dropzone = document.getElementById('dropzone');
  const trackInfo = document.getElementById('track-info');
  const trackNameDisplay = document.getElementById('track-name-display');
  const progressBarContainer = document.getElementById('progress-bar-container');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const timeDisplay = document.getElementById('time-display');
  
  const modeSelect = document.getElementById('visual-mode-select');
  const themeSelect = document.getElementById('theme-select');
  const sensitivitySlider = document.getElementById('sensitivity-slider');
  const sensitivityValue = document.getElementById('sensitivity-value');
  const speedSlider = document.getElementById('speed-slider');
  const speedValue = document.getElementById('speed-value');
  const particleSlider = document.getElementById('particle-slider');
  const particleValue = document.getElementById('particle-value');
  
  const playPauseBtn = document.getElementById('play-pause-btn');
  const playIconContainer = document.getElementById('play-icon-container');
  const playBtnText = document.getElementById('play-btn-text');
  
  const volumeSlider = document.getElementById('volume-slider');
  const volumeValue = document.getElementById('volume-value');
  
  const snapshotBtn = document.getElementById('snapshot-btn');
  const recordBtn = document.getElementById('record-btn');
  const recordIconContainer = document.getElementById('record-icon-container');
  const recordBtnText = document.getElementById('record-btn-text');
  
  const dashboard = document.getElementById('control-dashboard');
  const toggleDashboardBtn = document.getElementById('toggle-dashboard-btn');
  const toastContainer = document.getElementById('toast-container');

  // Shared Audio Element for local file playback
  const audioEl = new Audio();
  audioEl.crossOrigin = 'anonymous';
  let mediaElementSource = null;
  let micStream = null;
  let micSourceNode = null;
  
  // Media Recording Variables
  let mediaRecorder = null;
  let recordedChunks = [];
  let isRecording = false;
  
  // Audio Nodes configuration
  let speakerGainNode = null;
  let recordingDestNode = null;

  // Custom audio routing setup inside the visualizer context
  function setupAudioRouting() {
    try {
      visualizer.initAudio();
      
      const ctx = visualizer.audioCtx;
      if (!ctx) return;
      
      // Check if the routing graph has already been split
      if (!speakerGainNode) {
        // Disconnect default visualizer paths
        visualizer.analyser.disconnect();
        
        // 1. Create a dedicated Speaker Gain node
        speakerGainNode = ctx.createGain();
        speakerGainNode.gain.setValueAtTime(parseFloat(volumeSlider.value), ctx.currentTime);
        
        // 2. Connect Analyser -> Speaker Gain -> Destination
        visualizer.analyser.connect(speakerGainNode);
        speakerGainNode.connect(ctx.destination);
      }
      
      if (!recordingDestNode) {
        // 3. Create MediaStream destination for recording
        if (typeof ctx.createMediaStreamAudioDestination === 'function') {
          recordingDestNode = ctx.createMediaStreamAudioDestination();
          visualizer.analyser.connect(recordingDestNode);
        } else {
          console.warn('createMediaStreamAudioDestination is not supported in this browser.');
        }
      }
    } catch (e) {
      console.error('Error setting up audio routing:', e);
    }
  }

  // Toast Notification System
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast glass-panel ${type}`;
    
    let iconSvg = infoIconSvg;
    if (type === 'success') iconSvg = successIconSvg;
    if (type === 'error') iconSvg = errorIconSvg;
    
    toast.innerHTML = `
      ${iconSvg}
      <span>${message}</span>
    `;
    toastContainer.appendChild(toast);
    
    // Remove toast after animation plays (3.5s)
    setTimeout(() => {
      toast.remove();
    }, 3500);
  }

  // ==========================================
  // INPUT SOURCE SWITCHING
  // ==========================================
  async function handleSourceChange() {
    // 1. Terminate running sources
    stopProceduralSynth();
    pauseFilePlayback();
    await stopMicrophone();
    
    const source = sourceSelect.value;
    
    // Update UI elements depending on chosen source
    if (source === 'synth') {
      fileUploadZone.style.display = 'none';
      trackInfo.style.display = 'none';
      playPauseBtn.style.display = 'flex';
      playBtnText.textContent = 'Start Synthesizer';
      playIconContainer.innerHTML = playIconSvg;
    } else if (source === 'file') {
      fileUploadZone.style.display = 'block';
      trackInfo.style.display = 'flex';
      playPauseBtn.style.display = 'flex';
      playBtnText.textContent = 'Play Audio File';
      playIconContainer.innerHTML = playIconSvg;
    } else if (source === 'mic') {
      fileUploadZone.style.display = 'none';
      trackInfo.style.display = 'none';
      playPauseBtn.style.display = 'none'; // Mic is real-time, no play/pause transport needed
      
      // Auto-start microphone streaming
      await startMicrophone();
    }
  }
  
  sourceSelect.addEventListener('change', handleSourceChange);

  // ==========================================
  // PROCEDURAL SYNTH CONTROLS
  // ==========================================
  function startProceduralSynth() {
    setupAudioRouting();
    if (visualizer.audioCtx.state === 'suspended') {
      visualizer.audioCtx.resume();
    }
    // Set speaker gain back to normal
    speakerGainNode.gain.setValueAtTime(parseFloat(volumeSlider.value), visualizer.audioCtx.currentTime);
    
    visualizer.startProceduralSynth();
    playPauseBtn.classList.add('active');
    playIconContainer.innerHTML = pauseIconSvg;
    playBtnText.textContent = 'Pause Synthesizer';
    showToast('Procedural Synthesizer started', 'success');
  }

  function stopProceduralSynth() {
    visualizer.stopProceduralSynth();
    playPauseBtn.classList.remove('active');
    playIconContainer.innerHTML = playIconSvg;
    playBtnText.textContent = 'Start Synthesizer';
  }

  // ==========================================
  // LOCAL FILE CONTROLS
  // ==========================================
  function loadFile(file) {
    if (!file) return;
    
    const fileURL = URL.createObjectURL(file);
    audioEl.src = fileURL;
    trackNameDisplay.textContent = file.name;
    
    // Reset progress tracker
    progressBarFill.style.width = '0%';
    timeDisplay.textContent = '00:00 / 00:00';
    
    playPauseBtn.classList.remove('active');
    playIconContainer.innerHTML = playIconSvg;
    playBtnText.textContent = 'Play Audio File';
    
    showToast(`Loaded: ${file.name}`, 'success');
  }

  function playFilePlayback() {
    if (!audioEl.src) {
      showToast('Please load an audio file first.', 'error');
      return;
    }

    setupAudioRouting();
    if (visualizer.audioCtx.state === 'suspended') {
      visualizer.audioCtx.resume();
    }
    
    // Initialize audio node once for the audio tag
    if (!mediaElementSource) {
      mediaElementSource = visualizer.audioCtx.createMediaElementSource(audioEl);
      mediaElementSource.connect(visualizer.analyser);
    }
    
    // Restore normal volume level
    speakerGainNode.gain.setValueAtTime(parseFloat(volumeSlider.value), visualizer.audioCtx.currentTime);
    
    audioEl.play().then(() => {
      playPauseBtn.classList.add('active');
      playIconContainer.innerHTML = pauseIconSvg;
      playBtnText.textContent = 'Pause Audio';
    }).catch(err => {
      showToast('Audio playback failed: ' + err.message, 'error');
    });
  }

  function pauseFilePlayback() {
    audioEl.pause();
    playPauseBtn.classList.remove('active');
    playIconContainer.innerHTML = playIconSvg;
    playBtnText.textContent = 'Play Audio';
  }

  // Time & Progress Bar listeners
  audioEl.addEventListener('timeupdate', () => {
    if (audioEl.duration) {
      const pct = (audioEl.currentTime / audioEl.duration) * 100;
      progressBarFill.style.width = `${pct}%`;
      
      const curMin = Math.floor(audioEl.currentTime / 60).toString().padStart(2, '0');
      const curSec = Math.floor(audioEl.currentTime % 60).toString().padStart(2, '0');
      const durMin = Math.floor(audioEl.duration / 60).toString().padStart(2, '0');
      const durSec = Math.floor(audioEl.duration % 60).toString().padStart(2, '0');
      
      timeDisplay.textContent = `${curMin}:${curSec} / ${durMin}:${durSec}`;
    }
  });

  progressBarContainer.addEventListener('click', (e) => {
    if (audioEl.duration) {
      const rect = progressBarContainer.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const pct = clickX / rect.width;
      audioEl.currentTime = pct * audioEl.duration;
    }
  });

  // Drag and Drop File Handlers
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      loadFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      loadFile(e.target.files[0]);
    }
  });

  // ==========================================
  // MICROPHONE CONTROLS
  // ==========================================
  async function startMicrophone() {
    setupAudioRouting();
    
    // Mute speaker output to avoid feedback loop
    speakerGainNode.gain.setValueAtTime(0.0, visualizer.audioCtx.currentTime);
    
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      
      const ctx = visualizer.audioCtx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      
      micSourceNode = ctx.createMediaStreamSource(micStream);
      micSourceNode.connect(visualizer.analyser);
      
      showToast('Microphone connected. Feedback muted.', 'success');
    } catch (err) {
      showToast('Microphone access denied or unavailable: ' + err.message, 'error');
      // Revert back to procedural synth mode
      sourceSelect.value = 'synth';
      handleSourceChange();
    }
  }

  async function stopMicrophone() {
    if (micStream) {
      micStream.getTracks().forEach(track => track.stop());
      micStream = null;
    }
    
    if (micSourceNode) {
      micSourceNode.disconnect();
      micSourceNode = null;
    }
  }

  // ==========================================
  // SHARED PLAY/PAUSE TRANSPORT TRIGGER
  // ==========================================
  function togglePlayPause() {
    const source = sourceSelect.value;
    if (source === 'synth') {
      if (visualizer.synthActive) {
        stopProceduralSynth();
      } else {
        startProceduralSynth();
      }
    } else if (source === 'file') {
      if (audioEl.paused) {
        playFilePlayback();
      } else {
        pauseFilePlayback();
      }
    }
  }

  playPauseBtn.addEventListener('click', togglePlayPause);

  // ==========================================
  // VISUAL SETTINGS INPUTS BINDING
  // ==========================================
  modeSelect.addEventListener('change', () => {
    visualizer.setMode(modeSelect.value);
  });

  themeSelect.addEventListener('change', () => {
    const val = themeSelect.value;
    visualizer.setTheme(val);
    document.body.setAttribute('data-theme', val);
  });

  sensitivitySlider.addEventListener('input', () => {
    const val = parseFloat(sensitivitySlider.value);
    sensitivityValue.textContent = `${val.toFixed(1)}x`;
    visualizer.sensitivity = val;
  });

  speedSlider.addEventListener('input', () => {
    const val = parseFloat(speedSlider.value);
    speedValue.textContent = `${val.toFixed(1)}x`;
    visualizer.speed = val;
  });

  particleSlider.addEventListener('input', () => {
    const val = parseInt(particleSlider.value);
    particleValue.textContent = val;
    visualizer.maxParticles = val;
    // Re-create visual objects to accommodate particle size change
    visualizer.createVisualObjects();
  });

  volumeSlider.addEventListener('input', () => {
    const val = parseFloat(volumeSlider.value);
    volumeValue.textContent = `${Math.round(val * 100)}%`;
    
    // Prevent overriding mic feedback protection
    if (sourceSelect.value !== 'mic' && speakerGainNode) {
      visualizer.setVolume(val);
    }
  });

  // ==========================================
  // PHOTO SNAPSHOT TRIGGERS
  // ==========================================
  function takeSnapshot() {
    if (!visualizer.renderer) return;
    
    try {
      // Get base64 representation of drawing buffer
      const dataURL = visualizer.renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `orbit-synesthesia-snapshot-${Date.now()}.png`;
      link.href = dataURL;
      link.click();
      
      showToast('High-definition frame captured!', 'success');
    } catch (err) {
      showToast('Snapshot failed: ' + err.message, 'error');
    }
  }

  snapshotBtn.addEventListener('click', takeSnapshot);

  // ==========================================
  // VIDEO RECORDING ENGINE
  // ==========================================
  function toggleRecording() {
    setupAudioRouting();
    
    if (!isRecording) {
      startRecording();
    } else {
      stopRecording();
    }
  }

  function startRecording() {
    recordedChunks = [];
    isRecording = true;
    recordSeconds = 0;
    
    // Ensure AudioContext is active so that audio nodes are generating frames for the recorder
    if (visualizer.audioCtx && visualizer.audioCtx.state === 'suspended') {
      visualizer.audioCtx.resume();
    }
    
    // 1. Capture video track from Canvas stream with cross-browser safety
    const canvas = visualizer.canvas;
    let canvasStream = null;
    
    if (typeof canvas.captureStream === 'function') {
      canvasStream = canvas.captureStream(30);
    } else if (typeof canvas.mozCaptureStream === 'function') {
      canvasStream = canvas.mozCaptureStream(30);
    }
    
    if (!canvasStream) {
      showToast('Canvas video capture is not supported in this browser.', 'error');
      isRecording = false;
      return;
    }
    
    const videoTracks = canvasStream.getVideoTracks();
    
    // 2. Fetch audio track from the recording destination node safely
    let audioTracks = [];
    if (recordingDestNode && recordingDestNode.stream) {
      audioTracks = recordingDestNode.stream.getAudioTracks();
    } else {
      showToast('Audio recording unsupported. Capturing video only.', 'warning');
    }
    
    // 3. Combined multiplexed stream
    const tracks = [...videoTracks, ...audioTracks];
    const combinedStream = new MediaStream(tracks);
    
    // 4. Initialize MediaRecorder options with broad compatibility fallbacks
    let options = { mimeType: 'video/webm;codecs=vp8,opus' };
    
    if (typeof MediaRecorder.isTypeSupported === 'function') {
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/webm;codecs=vp9,opus' };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/webm' };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/mp4;codecs=h264' };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/mp4' };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = {}; // Browser default fallback
      }
    } else {
      options = {}; // Basic default fallback
    }
    
    try {
      mediaRecorder = new MediaRecorder(combinedStream, options);
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunks.push(e.data);
        }
      };
      
      mediaRecorder.onerror = (err) => {
        showToast('Recorder error: ' + err.message, 'error');
        console.error('MediaRecorder error:', err);
      };
      
      mediaRecorder.onstop = () => {
        console.log('MediaRecorder stopped. Chunks collected:', recordedChunks.length);
        if (recordedChunks.length === 0) {
          showToast('Recording failed: No media data captured. Try active playback first.', 'error');
          return;
        }
        
        const mime = mediaRecorder.mimeType || 'video/webm';
        const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(recordedChunks, { type: mime });
        const url = URL.createObjectURL(blob);
        
        // Append anchor to DOM, trigger download, then remove it (required by Firefox/Safari)
        const a = document.createElement('a');
        a.href = url;
        a.download = `orbit-synesthesia-capture-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        // Direct download fallback link within the toast
        showToast(`Capture complete! <a href="${url}" download="orbit-synesthesia-capture.${ext}" style="color: var(--secondary-color); text-decoration: underline; font-weight: 600;">Click here to download</a> if it did not start automatically.`, 'success');
        
        // Delay URL revocation to allow manual download fallback
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      };
      
      // Flush chunks every 1000ms (guarantees chunk capture and stable memory)
      mediaRecorder.start(1000);
      
      // Start button timer to show elapsed time and current file size in real-time
      recordTimer = setInterval(() => {
        recordSeconds++;
        const mins = Math.floor(recordSeconds / 60).toString().padStart(2, '0');
        const secs = (recordSeconds % 60).toString().padStart(2, '0');
        const totalSize = recordedChunks.reduce((acc, chunk) => acc + chunk.size, 0);
        const sizeMB = (totalSize / (1024 * 1024)).toFixed(1);
        recordBtnText.textContent = `Stop (${mins}:${secs} - ${sizeMB}MB)`;
      }, 1000);
      
      // Update UI state
      recordBtn.classList.add('recording');
      recordIconContainer.innerHTML = stopIconSvg;
      
      showToast('Lossless video capture started...', 'success');
    } catch (err) {
      showToast('Recording failed to start: ' + err.message, 'error');
      console.error('Recording initialization error:', err);
      isRecording = false;
    }
  }

  function stopRecording() {
    // Clear live button timer
    if (recordTimer) {
      clearInterval(recordTimer);
      recordTimer = null;
    }
    
    try {
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
    } catch (err) {
      console.error('Error stopping MediaRecorder:', err);
      showToast('Failed to stop recording correctly: ' + err.message, 'error');
    }
    
    // Restore UI state
    recordBtn.classList.remove('recording');
    recordIconContainer.innerHTML = recordIconSvg;
    recordBtnText.textContent = 'Record Video';
    
    isRecording = false;
  }

  recordBtn.addEventListener('click', toggleRecording);

  // ==========================================
  // SIDEBAR CONTROL TOGGLES
  // ==========================================
  function toggleDashboard() {
    dashboard.classList.toggle('collapsed');
    toggleDashboardBtn.classList.toggle('moved');
    
    if (dashboard.classList.contains('collapsed')) {
      toggleDashboardBtn.innerHTML = chevronRightSvg;
    } else {
      toggleDashboardBtn.innerHTML = chevronLeftSvg;
    }
  }

  toggleDashboardBtn.addEventListener('click', toggleDashboard);

  // ==========================================
  // KEYBOARD BINDINGS INTERACTION
  // ==========================================
  window.addEventListener('keydown', (e) => {
    // Focus check: bypass shortcut commands when typing inside search lists / forms
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') {
      return;
    }
    
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlayPause();
    }
    if (e.code === 'KeyS') {
      e.preventDefault();
      takeSnapshot();
    }
    if (e.code === 'KeyR') {
      e.preventDefault();
      toggleRecording();
    }
    if (e.code === 'KeyH') {
      e.preventDefault();
      toggleDashboard();
    }
  });

  // ==========================================
  // INITIAL STATE SYNCHRONIZATION
  // ==========================================
  function syncVisualizerSettings() {
    // Set variables on the visualizer directly without triggering double mesh rebuilds
    visualizer.mode = modeSelect.value;
    visualizer.theme = themeSelect.value;
    document.body.setAttribute('data-theme', themeSelect.value);
    
    visualizer.sensitivity = parseFloat(sensitivitySlider.value);
    sensitivityValue.textContent = `${visualizer.sensitivity.toFixed(1)}x`;
    
    visualizer.speed = parseFloat(speedSlider.value);
    speedValue.textContent = `${visualizer.speed.toFixed(1)}x`;
    
    visualizer.maxParticles = parseInt(particleSlider.value);
    particleValue.textContent = visualizer.maxParticles;
    
    const vol = parseFloat(volumeSlider.value);
    volumeValue.textContent = `${Math.round(vol * 100)}%`;
    if (speakerGainNode) {
      speakerGainNode.gain.setValueAtTime(vol, visualizer.audioCtx.currentTime);
    } else {
      visualizer.setVolume(vol);
    }
    
    // Rebuild visual meshes once with synchronized values
    visualizer.createVisualObjects();
  }

  // ==========================================
  // DIAGNOSTIC DEBUG CONSOLE LOGGER
  // ==========================================
  const debugConsole = document.getElementById('debug-console');
  const debugLogList = document.getElementById('debug-log-list');
  const closeDebugBtn = document.getElementById('close-debug-btn');

  function logDebugError(msg) {
    debugConsole.style.display = 'block';
    const logItem = document.createElement('div');
    logItem.style.borderBottom = '1px solid rgba(255, 255, 255, 0.08)';
    logItem.style.paddingBottom = '3px';
    logItem.style.lineHeight = '1.4';
    logItem.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    debugLogList.appendChild(logItem);
    debugConsole.scrollTop = debugConsole.scrollHeight;
  }

  // Intercept window uncaught errors
  window.addEventListener('error', (e) => {
    logDebugError(`${e.message} (${e.filename}:${e.lineno})`);
  });

  // Intercept promise rejections
  window.addEventListener('unhandledrejection', (e) => {
    logDebugError(`Unhandled Rejection: ${e.reason}`);
  });

  // Intercept console.error
  const originalConsoleError = console.error;
  console.error = function (...args) {
    originalConsoleError.apply(console, args);
    logDebugError(args.join(' '));
  };

  closeDebugBtn.addEventListener('click', () => {
    debugConsole.style.display = 'none';
  });

  // Run initial state synchronization on load
  handleSourceChange();
  syncVisualizerSettings();
});
