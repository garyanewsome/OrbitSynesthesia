// OrbitSynesthesia Visualizer Core Engine

// Self-contained Perlin Noise generator to eliminate SimplexNoise CDN dependencies
class ImprovedNoise {
  constructor() {
    this.p = new Uint8Array(512);
    const permutation = [151,160,137,91,90,15,
      131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,
      190, 6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,
      88,237,149,56,87,174,20,125,136,171,168, 68,175,74,165,71,134,139,48,27,166,
      77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,
      102,143,54, 65,25,63,161, 1,216,80,73,209,76,132,187,208, 89,18,169,200,196,
      135,130,116,188,159,86,164,100,109,198,173,186, 3,64,52,217,226,250,124,123,
      5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,162,119,171,205,45,93,
      249,150,24,141,34,173,121,50,44,251,223,122,250,127,97,228,251,34,242,193,238,
      210,144,12,191,179,162,241, 81,51,145,235,249,14,239,107,49,192,214, 31,181,
      199,106,157,184, 84,204,176,115,121,50,45,127, 4,150,254,138,236,205,93,222,
      114,67,29,24,72,243,141,128,195,78,252,97,12,21,224,203,125,235,193,242,211,
      176,57,112,144,30,8,22,122,156,21,120,43,84,170,94,121,167,251,99,224,43,156,
      228,89,9,120,3,127,228
    ];
    for (let i = 0; i < 256; i++) {
      this.p[i] = permutation[i];
      this.p[256 + i] = permutation[i];
    }
  }

  fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  lerp(t, a, b) { return a + t * (b - a); }
  grad(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  noise(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;

    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);

    const u = this.fade(x);
    const v = this.fade(y);
    const w = this.fade(z);

    const A = this.p[X] + Y;
    const AA = this.p[A] + Z;
    const AB = this.p[A + 1] + Z;
    const B = this.p[X + 1] + Y;
    const BA = this.p[B] + Z;
    const BB = this.p[B + 1] + Z;

    return this.lerp(w, this.lerp(v, this.lerp(u, this.grad(this.p[AA], x, y, z),
                                                  this.grad(this.p[BA], x - 1, y, z)),
                                    this.lerp(u, this.grad(this.p[AB], x, y - 1, z),
                                                  this.grad(this.p[BB], x - 1, y - 1, z))),
                    this.lerp(v, this.lerp(u, this.grad(this.p[AA + 1], x, y, z - 1),
                                                  this.grad(this.p[BA + 1], x - 1, y, z - 1)),
                                    this.lerp(u, this.grad(this.p[AB + 1], x, y - 1, z - 1),
                                                  this.grad(this.p[BB + 1], x - 1, y - 1, z - 1))));
  }
}

class AudioVisualizer {
  constructor() {
    this.canvas = document.getElementById('visualizer-canvas');
    this.container = document.getElementById('canvas-container');
    
    // Core parameters (linked to UI)
    this.sensitivity = 1.5;
    this.speed = 1.0;
    this.maxParticles = 1000;
    this.theme = 'cyberpunk';
    this.mode = 'sphere';
    
    // Web Audio state
    this.audioCtx = null;
    this.analyser = null;
    this.gainNode = null;
    this.dataArray = null;
    
    // Audio Frequency Bands (normalized 0 - 1)
    this.audioData = {
      bass: 0,
      mids: 0,
      highs: 0,
      volume: 0
    };
    
    // Procedural Synth state
    this.synthInterval = null;
    this.synthStep = 0;
    this.synthActive = false;
    this.synthNodes = [];
    
    // Three.js State
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.lights = {};
    
    // Visual objects
    this.mainMesh = null;
    this.particleSystem = null;
    this.waveformBars = [];
    this.terrainGrid = null;
    this.clock = new THREE.Clock();
    this.simplex = new ImprovedNoise();
    
    // Resize listener
    window.addEventListener('resize', this.onWindowResize.bind(this));
  }
  
  // Initialize Web Audio Graph
  initAudio() {
    if (this.audioCtx) return;
    
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass();
    
    // Create Analyser
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024; // 512 frequency bins
    const bufferLength = this.analyser.frequencyBinCount;
    this.dataArray = new Uint8Array(bufferLength);
    
    // Create Master Gain
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.setValueAtTime(0.8, this.audioCtx.currentTime);
    
    // Route analyser -> master gain -> destination
    this.analyser.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);
  }
  
  // Set master volume
  setVolume(volume) {
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.linearRampToValueAtTime(volume, this.audioCtx.currentTime + 0.05);
    }
  }

  // Initialize Three.js WebGL Scene
  initThree() {
    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x030008, 0.015);
    
    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 0, 50);
    
    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true // Required for canvas.toDataURL snapshots
    });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    
    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0x0a0515, 1.5);
    this.scene.add(ambientLight);
    
    const pointLight1 = new THREE.PointLight(0xff00ff, 3, 100);
    pointLight1.position.set(20, 20, 20);
    this.scene.add(pointLight1);
    this.lights.point1 = pointLight1;
    
    const pointLight2 = new THREE.PointLight(0x00ffff, 3, 100);
    pointLight2.position.set(-20, -20, 20);
    this.scene.add(pointLight2);
    this.lights.point2 = pointLight2;
    
    // Directional rim light
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
    dirLight.position.set(0, 10, -10);
    this.scene.add(dirLight);
    
    // 5. OrbitControls
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxDistance = 150;
    this.controls.minDistance = 10;
    
    // Create initial mesh
    this.createVisualObjects();
    
    // Run loop
    this.animate();
  }
  
  onWindowResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }
  
  // Creates visual items depending on the mode selection
  createVisualObjects() {
    // Clear old visual objects
    this.clearVisuals();
    
    // Fetch palette colors based on theme
    const themeColors = this.getThemeColors();
    this.renderer.setClearColor(themeColors.bg, 1);
    this.scene.fog.color.setHex(themeColors.bg);
    
    // Setup background particles
    this.createParticles(themeColors);
    
    if (this.mode === 'sphere') {
      this.createSphereScene(themeColors);
    } else if (this.mode === 'tunnel') {
      this.createTunnelScene(themeColors);
    } else if (this.mode === 'waveform') {
      this.createWaveformScene(themeColors);
    }
  }
  
  clearVisuals() {
    if (this.mainMesh) {
      this.scene.remove(this.mainMesh);
      if (this.mainMesh.geometry) this.mainMesh.geometry.dispose();
      if (this.mainMesh.material) {
        if (Array.isArray(this.mainMesh.material)) {
          this.mainMesh.material.forEach(m => m.dispose());
        } else {
          this.mainMesh.material.dispose();
        }
      }
      this.mainMesh = null;
    }
    
    if (this.particleSystem) {
      this.scene.remove(this.particleSystem);
      this.particleSystem.geometry.dispose();
      this.particleSystem.material.dispose();
      this.particleSystem = null;
    }
    
    if (this.terrainGrid) {
      this.scene.remove(this.terrainGrid);
      this.terrainGrid.geometry.dispose();
      this.terrainGrid.material.dispose();
      this.terrainGrid = null;
    }
    
    this.waveformBars.forEach(bar => {
      this.scene.remove(bar);
      bar.geometry.dispose();
      bar.material.dispose();
    });
    this.waveformBars = [];
  }
  
  // Create static floating particles
  createParticles(colors) {
    const particleGeo = new THREE.BufferGeometry();
    const count = this.maxParticles;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    
    for (let i = 0; i < count * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 150;
      positions[i + 1] = (Math.random() - 0.5) * 150;
      positions[i + 2] = (Math.random() - 0.5) * 150;
      sizes[i / 3] = Math.random() * 2 + 0.5;
    }
    
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    // Glowing circle particle texture using HTML canvas
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 16;
    pCanvas.height = 16;
    const pCtx = pCanvas.getContext('2d');
    const grad = pCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 16, 16);
    
    const pTexture = new THREE.CanvasTexture(pCanvas);
    
    const particleMat = new THREE.PointsMaterial({
      color: colors.secondary,
      size: 1.0,
      map: pTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.particleSystem = new THREE.Points(particleGeo, particleMat);
    this.scene.add(this.particleSystem);
  }
  
  // Mode 1: Sphere Scene
  createSphereScene(colors) {
    const geometry = new THREE.SphereGeometry(15, 64, 64);
    
    // Keep a copy of original positions for deformation calculations
    this.originalPositions = geometry.attributes.position.clone();
    
    const material = new THREE.MeshPhysicalMaterial({
      color: colors.primary,
      emissive: colors.primary,
      emissiveIntensity: 0.15,
      roughness: 0.2,
      metalness: 0.8,
      wireframe: true,
      flatShading: true,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1
    });
    
    this.mainMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.mainMesh);
    
    // Set camera position
    this.camera.position.set(0, 0, 45);
    this.controls.target.set(0, 0, 0);
  }
  
  // Mode 2: Tunnel Scene
  createTunnelScene(colors) {
    // Retro-futuristic Torus Knot Tunnel
    const geometry = new THREE.TorusKnotGeometry(12, 3, 200, 32, 3, 4);
    
    const material = new THREE.MeshStandardMaterial({
      color: colors.primary,
      emissive: colors.secondary,
      emissiveIntensity: 0.3,
      wireframe: true,
      roughness: 0.1,
      metalness: 0.9
    });
    
    this.mainMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.mainMesh);
    
    this.camera.position.set(0, 0, 40);
    this.controls.target.set(0, 0, 0);
  }
  
  // Mode 3: Waveform Scene
  createWaveformScene(colors) {
    // 1. Grid terrain landscape
    const gridGeo = new THREE.PlaneGeometry(100, 100, 40, 40);
    gridGeo.rotateX(-Math.PI / 2);
    this.originalGridPositions = gridGeo.attributes.position.clone();
    
    const gridMat = new THREE.MeshStandardMaterial({
      color: colors.primary,
      emissive: colors.secondary,
      emissiveIntensity: 0.1,
      wireframe: true,
      roughness: 0.8
    });
    
    this.terrainGrid = new THREE.Mesh(gridGeo, gridMat);
    this.terrainGrid.position.set(0, -15, 0);
    this.scene.add(this.terrainGrid);
    
    // 2. Circular array of glowing vertical bars
    const barCount = 64;
    const radius = 18;
    const barWidth = 0.8;
    
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      
      const barGeo = new THREE.BoxGeometry(barWidth, 10, barWidth);
      // Shift pivot to bottom of box
      barGeo.translate(0, 5, 0);
      
      // Interpolate colors along the circular ring
      const colorInstance = new THREE.Color().lerpColors(
        new THREE.Color(colors.primary),
        new THREE.Color(colors.secondary),
        i / barCount
      );
      
      const barMat = new THREE.MeshPhysicalMaterial({
        color: colorInstance,
        emissive: colorInstance,
        emissiveIntensity: 0.4,
        roughness: 0.1,
        metalness: 0.9,
        flatShading: true
      });
      
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(x, -15, z);
      bar.lookAt(0, -15, 0);
      
      this.scene.add(bar);
      this.waveformBars.push(bar);
    }
    
    this.camera.position.set(0, 15, 45);
    this.controls.target.set(0, -5, 0);
  }
  
  // Helpers to get theme HEX color mappings
  getThemeColors() {
    switch (this.theme) {
      case 'synthwave':
        return { bg: 0x120120, primary: 0xf000ff, secondary: 0xffde00 };
      case 'deepocean':
        return { bg: 0x010b14, primary: 0x00ffaa, secondary: 0x00a2ff };
      case 'solarflare':
        return { bg: 0x0f0802, primary: 0xff5500, secondary: 0xffcc00 };
      case 'cyberpunk':
      default:
        return { bg: 0x030008, primary: 0xff007f, secondary: 0x00f0ff };
    }
  }
  
  // Extract frequency data and map it
  updateAudioFrequencies() {
    if (!this.analyser) return;
    
    this.analyser.getByteFrequencyData(this.dataArray);
    
    let bassSum = 0;
    let midsSum = 0;
    let highsSum = 0;
    
    const len = this.dataArray.length;
    
    // Group frequency bins (512 total)
    // Bass: 0 to 24 (~20 - 200 Hz)
    const bassEnd = Math.floor(len * 0.05);
    // Mids: 25 to 180 (~200 - 1500 Hz)
    const midsEnd = Math.floor(len * 0.35);
    
    for (let i = 0; i < len; i++) {
      const val = this.dataArray[i] / 255;
      if (i < bassEnd) {
        bassSum += val;
      } else if (i < midsEnd) {
        midsSum += val;
      } else {
        highsSum += val;
      }
    }
    
    this.audioData.bass = (bassSum / bassEnd) * this.sensitivity;
    this.audioData.mids = (midsSum / (midsEnd - bassEnd)) * this.sensitivity;
    this.audioData.highs = (highsSum / (len - midsEnd)) * this.sensitivity;
    
    // Overall volume
    this.audioData.volume = (this.audioData.bass + this.audioData.mids + this.audioData.highs) / 3;
    
    // Clamp to make math predictable
    this.audioData.bass = Math.min(Math.max(this.audioData.bass, 0), 4);
    this.audioData.mids = Math.min(Math.max(this.audioData.mids, 0), 4);
    this.audioData.highs = Math.min(Math.max(this.audioData.highs, 0), 4);
    this.audioData.volume = Math.min(Math.max(this.audioData.volume, 0), 4);
  }
  
  // Primary Animation Loop
  animate() {
    requestAnimationFrame(this.animate.bind(this));
    
    if (this.renderer && this.renderer.getContext() && this.renderer.getContext().isContextLost()) {
      return;
    }
    
    const elapsedTime = this.clock.getElapsedTime();
    
    // Fetch current audio frequencies
    this.updateAudioFrequencies();
    
    // Orbit control update
    if (this.controls) this.controls.update();
    
    // Dynamic lighting reactions
    if (this.lights.point1 && this.lights.point2) {
      const baseIntensity = 3.0;
      this.lights.point1.intensity = baseIntensity + this.audioData.bass * 8;
      this.lights.point2.intensity = baseIntensity + this.audioData.highs * 8;
      
      // Slowly rotate lights around scene
      const lightAngle = elapsedTime * 0.3;
      this.lights.point1.position.x = Math.cos(lightAngle) * 35;
      this.lights.point1.position.z = Math.sin(lightAngle) * 35;
      this.lights.point2.position.x = -Math.cos(lightAngle) * 35;
      this.lights.point2.position.z = -Math.sin(lightAngle) * 35;
    }
    
    // Update active visualization mode
    if (this.mode === 'sphere' && this.mainMesh) {
      this.animateSphere(elapsedTime);
    } else if (this.mode === 'tunnel' && this.mainMesh) {
      this.animateTunnel(elapsedTime);
    } else if (this.mode === 'waveform') {
      this.animateWaveform(elapsedTime);
    }
    
    // Animate background particles
    if (this.particleSystem) {
      const positions = this.particleSystem.geometry.attributes.position.array;
      const count = this.maxParticles;
      const speedModifier = 0.1 * this.speed * (1.0 + this.audioData.bass * 2.0);
      
      for (let i = 0; i < count; i++) {
        // Wobble particles and shift on Z axis
        positions[i * 3 + 2] += speedModifier; // Move forward
        
        // Wrap around bounds
        if (positions[i * 3 + 2] > 75) {
          positions[i * 3 + 2] = -75;
          positions[i * 3] = (Math.random() - 0.5) * 150;
          positions[i * 3 + 1] = (Math.random() - 0.5) * 150;
        }
      }
      this.particleSystem.geometry.attributes.position.needsUpdate = true;
      this.particleSystem.rotation.y = elapsedTime * 0.02 * this.speed;
    }
    
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
  
  // Animation: Sphere Mesh
  animateSphere(time) {
    // Rotations reactive to mids and highs
    this.mainMesh.rotation.y = time * 0.15 * this.speed + (this.audioData.mids * 0.05);
    this.mainMesh.rotation.x = time * 0.08 * this.speed + (this.audioData.highs * 0.03);
    
    // Bass pulse scale
    const targetScale = 1.0 + (this.audioData.bass * 0.25);
    this.mainMesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);
    
    // Vertex displacement using Perlin Noise + frequency parameters
    const geometry = this.mainMesh.geometry;
    const positions = geometry.attributes.position;
    const count = positions.count;
    
    const timeScale = time * 0.8 * this.speed;
    const noiseFreq = 0.1;
    const amp = 1.8 * this.audioData.mids; // deform scaled by mids
    
    for (let i = 0; i < count; i++) {
      const ox = this.originalPositions.getX(i);
      const oy = this.originalPositions.getY(i);
      const oz = this.originalPositions.getZ(i);
      
      // Calculate noise on original coordinate spherical surface
      const noise = this.simplex.noise(
        ox * noiseFreq + timeScale,
        oy * noiseFreq + timeScale,
        oz * noiseFreq + timeScale
      );
      
      // Displace along the normal vector (radial direction for sphere)
      const ratio = 1.0 + (noise * amp * 0.06);
      positions.setXYZ(i, ox * ratio, oy * ratio, oz * ratio);
    }
    
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    
    // Modulate glow colors inside materials
    const colors = this.getThemeColors();
    const meshColor = new THREE.Color(colors.primary);
    
    // High registers pulse emissive color brightness
    this.mainMesh.material.emissiveIntensity = 0.15 + this.audioData.highs * 1.5;
    this.mainMesh.material.color.lerp(meshColor.multiplyScalar(1.0 + this.audioData.highs), 0.1);
  }
  
  // Animation: Tunnel Knot
  animateTunnel(time) {
    // Travel camera down the tunnel or rotate the tunnel crazily
    this.mainMesh.rotation.z = time * 0.1 * this.speed;
    this.mainMesh.rotation.x = Math.sin(time * 0.2) * 0.3 * this.speed;
    
    // Reactive scale
    const scaleFactor = 1.0 + (this.audioData.bass * 0.18);
    this.mainMesh.scale.set(scaleFactor, scaleFactor, scaleFactor);
    
    this.mainMesh.material.emissiveIntensity = 0.3 + this.audioData.mids * 1.2;
    
    // Oscillate camera position (simulate screen shake / movement)
    if (this.audioData.bass > 1.2) {
      const shake = (this.audioData.bass - 1.2) * 0.2;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    
    // Slowly move camera forward/backward
    this.camera.position.z = 40 + Math.sin(time * 0.5) * 8;
  }
  
  // Animation: Waveform & Circular Bars
  animateWaveform(time) {
    // 1. Animate circular visualizer bars
    const barCount = this.waveformBars.length;
    if (this.analyser && this.dataArray && barCount > 0) {
      for (let i = 0; i < barCount; i++) {
        // Map bar index to frequency array index
        const dataIdx = Math.floor((i / barCount) * (this.dataArray.length * 0.6));
        const amp = (this.dataArray[dataIdx] / 255) * this.sensitivity;
        
        const scaleY = Math.max(0.1, amp * 5.5);
        const bar = this.waveformBars[i];
        
        // Smooth scale transition
        bar.scale.y = THREE.MathUtils.lerp(bar.scale.y, scaleY, 0.2);
        
        // Modulate emissive brightness relative to heights
        bar.material.emissiveIntensity = 0.4 + (amp * 1.5);
      }
    }
    
    // 2. Animate mesh terrain grid landscape
    if (this.terrainGrid) {
      const geometry = this.terrainGrid.geometry;
      const positions = geometry.attributes.position;
      const count = positions.count;
      
      const timeScale = time * 0.6 * this.speed;
      const waveFreq = 0.08;
      const waveHeight = 2.5 + (this.audioData.bass * 5.0);
      
      for (let i = 0; i < count; i++) {
        const x = this.originalGridPositions.getX(i);
        const z = this.originalGridPositions.getZ(i);
        
        // Compute wave pattern based on noise + audio mids
        const noiseVal = this.simplex.noise(
          x * waveFreq + timeScale,
          z * waveFreq + timeScale,
          0
        );
        
        const yVal = noiseVal * waveHeight + (this.audioData.mids * 2.0 * Math.sin(x * 0.1 + timeScale));
        positions.setY(i, yVal);
      }
      
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      
      // Terrain mesh updates
      this.terrainGrid.material.emissiveIntensity = 0.1 + this.audioData.mids * 0.8;
    }
  }
  
  // Set theme & recreate visual elements
  setTheme(themeName) {
    this.theme = themeName;
    if (this.renderer && this.scene) {
      this.createVisualObjects();
    }
  }
  
  // Set visualization mode
  setMode(modeName) {
    this.mode = modeName;
    if (this.renderer && this.scene) {
      this.createVisualObjects();
    }
  }

  // ==========================================
  // PROCEDURAL AMBIENT SYNTHESIZER
  // ==========================================
  startProceduralSynth() {
    if (this.synthActive) return;
    this.initAudio();
    
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    
    this.synthStep = 0;
    this.synthActive = true;
    
    // 150ms sequencer clock tick
    this.synthInterval = setInterval(() => {
      this.processSynthTick();
    }, 150);
    
    // Initial slow ambient chord
    this.playSynthChord();
  }
  
  stopProceduralSynth() {
    if (!this.synthActive) return;
    clearInterval(this.synthInterval);
    this.synthInterval = null;
    this.synthActive = false;
    
    // Stop all active synthesizers
    this.synthNodes.forEach(node => {
      try {
        node.stop();
      } catch (e) {}
    });
    this.synthNodes = [];
  }
  
  processSynthTick() {
    if (!this.audioCtx || !this.synthActive) return;
    
    const step = this.synthStep % 16;
    const now = this.audioCtx.currentTime;
    
    // Step Sequencer:
    // Ticks 0, 4, 8, 12: Kick Drum
    if (step === 0 || step === 4 || step === 8 || step === 12) {
      this.playProceduralKick(now);
    }
    
    // Ticks 2, 6, 10, 14: Hi-Hat
    if (step === 2 || step === 6 || step === 10 || step === 14) {
      this.playProceduralHiHat(now);
    }
    
    // Every 32 steps (approx 4.8 seconds), play a new chord
    if (this.synthStep % 32 === 0) {
      this.playSynthChord();
    }
    
    this.synthStep++;
  }
  
  // Kick Drum: sine pitch frequency sweep
  playProceduralKick(time) {
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    
    osc.connect(gain);
    // Connect synth voice to analyser!
    gain.connect(this.analyser);
    
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.12);
    
    gain.gain.setValueAtTime(1.0, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
    
    osc.start(time);
    osc.stop(time + 0.16);
    
    this.synthNodes.push(osc);
    // Garbage collection of older nodes
    if (this.synthNodes.length > 50) {
      this.synthNodes.shift();
    }
  }
  
  // Hi-Hat: highpass filtered white noise burst
  playProceduralHiHat(time) {
    // Generate white noise buffer
    const bufferSize = this.audioCtx.sampleRate * 0.05; // 50ms hi-hat
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseSource = this.audioCtx.createBufferSource();
    noiseSource.buffer = buffer;
    
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(8000, time);
    
    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    
    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);
    
    noiseSource.start(time);
    noiseSource.stop(time + 0.05);
  }
  
  // Slow Ambient Detuned Triangle Chord Pads
  playSynthChord() {
    if (!this.audioCtx || !this.synthActive) return;
    
    const chords = [
      [130.81, 196.00, 261.63, 311.13, 392.00], // C minor 9 (C3, G3, C4, Eb4, Bb4)
      [174.61, 261.63, 349.23, 440.00, 523.25], // F major (F3, C4, F4, A4, C5)
      [196.00, 293.66, 392.00, 466.16, 587.33], // G minor 7 (G3, D4, G4, Bb4, F5)
      [220.00, 329.63, 440.00, 554.37, 659.25]  // A minor / major 7 variants
    ];
    
    // Pick random chord from array
    const chordIndex = Math.floor(Math.random() * chords.length);
    const freqs = chords[chordIndex];
    const now = this.audioCtx.currentTime;
    const duration = 4.5;
    
    // Chord Master Gain
    const chordGain = this.audioCtx.createGain();
    chordGain.gain.setValueAtTime(0.0, now);
    chordGain.gain.linearRampToValueAtTime(0.25, now + 1.2); // Smooth attack
    chordGain.gain.exponentialRampToValueAtTime(0.001, now + duration); // Smooth release
    chordGain.connect(this.analyser);
    
    // LFO for sweeping lowpass filter
    const lfo = this.audioCtx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.2, now); // 0.2Hz sweep
    
    const lfoGain = this.audioCtx.createGain();
    lfoGain.gain.setValueAtTime(400, now);
    
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.Q.setValueAtTime(3.0, now);
    
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    filter.connect(chordGain);
    
    lfo.start(now);
    lfo.stop(now + duration);
    
    // Spawn voice oscillators for chord
    freqs.forEach(freq => {
      // Main oscillator
      const osc1 = this.audioCtx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      
      // Detuned oscillator for thick stereo feel
      const osc2 = this.audioCtx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq + (Math.random() * 2 - 1), now);
      
      const oscGain = this.audioCtx.createGain();
      oscGain.gain.setValueAtTime(0.12, now);
      
      osc1.connect(filter);
      osc2.connect(oscGain);
      oscGain.connect(filter);
      
      osc1.start(now);
      osc2.start(now);
      
      osc1.stop(now + duration);
      osc2.stop(now + duration);
      
      this.synthNodes.push(osc1, osc2);
    });
  }
}

// Bind to window to allow app.js access
window.AudioVisualizer = AudioVisualizer;
