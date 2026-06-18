# OrbitSynesthesia // Web-Based Generative Audio Visualizer

A hardware-accelerated, browser-based audio visualizer designed to ingest real-time audio streams, transform frequency spectra into geometric math arrays, and capture high-definition audio-reactive video performances completely client-side.

## Project Architecture

The application runs entirely within the browser's execution context, eliminating cloud dependencies. It establishes a parallel digital signal and rendering pipeline that synchronizes audio processing buffers directly with the GPU frame refresh rate, routing the combined matrix back into a localized recording stream.

               ┌──────────────────┐
               │   Audio Source   │ (MP3/WAV Local File or Mic Input)
               └────────┬─────────┘
                        │
        ┌───────────────┴───────────────┐
        ▼                               ▼

┌─────────────────┐             ┌─────────────────┐
│  AudioContext   │             │   AudioTrack    │ (Raw Digital Buffer)
└────────┬────────┘             └────────┬────────┘
│                               │
▼                               ▼
┌─────────────────┐                      │
│  AnalyserNode   │                      │
│ (FFT Data Array)│                      │
└────────┬────────┘                      │
│                               │
▼                               │
┌─────────────────┐                      │
│ Canvas / WebGL  │                      │
│  Render Loop    │                      │
└────────┬────────┘                      │
│                               │
▼ (60 FPS Stream)               │
┌─────────────────┐                      │
│  Canvas Stream  │                      │
└────────┬────────┘                      │
│                               │
└───────────────┬───────────────┘
▼
┌──────────────────┐
│ Combined Stream  │ (Video Tracks + Audio Tracks)
└────────┬─────────┘
│
▼
┌──────────────────┐
│ MediaRecorder API│ ──► [Generates High-Def .webm Output]
└──────────────────┘


---

## Core Infrastructure & APIs

### 1. Digital Signal Extraction (Web Audio API)
* **AudioContext Architecture:** Spins up an audio graph linking an audio element source node to a native `AnalyserNode`.
* **Fast Fourier Transform (FFT):** Configures the `fftSize` parameter (typically $512$ to $2048$ samples) to isolate clean data arrays representing frequencies from deep sub-bass up to crystal treble.
* **Data Extraction:** Implements an interactive loop using `getByteFrequencyData()` or `getFloatFrequencyData()` inside the frame rendering loop, updating a typed array every fractional millisecond.

### 2. Math-Driven Rendering (Canvas / WebGL / Three.js)
* **Frequency Mapping:** Maps the values of specific indices in the frequency array to physical structural variables:
  * **Bass Registers ($20\text{ Hz} - 150\text{ Hz}$):** Controls scale, displacement, camera shake, and explosive particle emission velocities.
  * **Mid Registers ($250\text{ Hz} - 2\text{ kHz}$):** Controls geometry warping, vertex deformation via custom vertex shaders, and organic shape morphing.
  * **High Registers ($4\text{ kHz} - 16\text{ kHz}$):** Controls color modulation, neon bloom intensities, and rapid particle flicker frequencies.
* **Execution Boundary:** Leverages `requestAnimationFrame` to synchronize mathematical parameter shifts directly with the monitor's native refresh cycle.

### 3. Native Export Engine (MediaRecorder API)
* **Lossless Capture:** Captures a high-performance stream directly from the viewport data buffer using `canvas.captureStream(60)`.
* **Audio Multiplexing:** Utilizes a `MediaStreamAudioDestinationNode` to feed the raw digital signal back into a multiplexer, binding it to the canvas stream so the final output file does not rely on room microphone leakage.
* **Local Processing:** Employs the `MediaRecorder` interface to record chunks sequentially in memory, outputting a high-definition, perfectly synced `.webm` container when interrupted by user key binding (`S` for snapshot, `R` for recording toggle).

---

## Technical Specifications & Mathematical Models

### Frequency-to-Geometry Normalization
To scale raw frequency amplitudes ($A \in [0, 255]$) down into usable geometric values for size, translation, or rotation matrices without clipping boundaries:

$$V_{\text{norm}} = \frac{A_i}{255} \cdot M_{\text{scalar}}$$

*Where $A_i$ represents the amplitude value at target frequency index $i$, and $M_{\text{scalar}}$ establishes the maximum geometric boundary.*

### Color Palette Interpolation
To dynamically sweep color properties along a sine curve relative to the track's overall mid-range energy boost, RGB vectors transition via time-elapsed phase tracking:

$$R_{\text{inst}} = \sin(\omega t + \phi_{\text{bass}}) \cdot 127 + 128$$

---

## Implementation Outline

### 1. Application Setup (`index.html` & `app.js`)
* Construct an unadorned viewport canvas matching container margins.
* Bind discrete key event listeners:
  * `Spacebar` $\to$ Play / Pause Transport toggle.
  * `KeyS` $\to$ Instantaneous base64 data snapshot download (`canvas.toDataURL('image/png')`).
  * `KeyR` $\to$ MediaRecorder execution toggle (Start/Stop capturing stream blobs).

### 2. Audio Visualization Block (`visualizer.js`)
* Initialize the Web Audio context graph on user interaction to clear browser security restrictions.
* Write the standard canvas clear or translucent feedback trace routine (`ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'`) to generate trailing ghostly motion visual artifacts behind moving geometry elements.

## Execution Requirements
* **Runtime Environment:** Modern evergreen browser (Chrome, Edge, Firefox, Safari) with WebGL2 support.
* **Development Server:** Simple local server mapping (Node `http-server`, Python `-m http.server`, or IDE Live Server) to bypass browser CORS constraints when importing local multi-track files.