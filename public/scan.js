import { element as h } from './elements.js';

const qrPattern = /^WZ1:([0-9a-f]{32})$/;
const codePattern = /^[0-9a-f]{32}$/;
const frameInterval = 125;
const maxFrameEdge = 960;
let nextPanelId = 0;

function cameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access was blocked. Allow access in your browser settings or enter the code below.';
    case 'NotFoundError':
      return 'No camera was found. Enter the code below.';
    case 'NotReadableError':
      return 'The camera is unavailable. Close other apps using it and try again, or enter the code below.';
    default:
      return 'Could not start the camera. Try again or enter the code below.';
  }
}

export function checkInPanel({ onCode }) {
  const id = 'check-in-' + ++nextPanelId;
  const title = h('h2', { id: id + '-title' }, 'Check in a ticket');
  const cameraButton = h('button', { class: 'scan-action', type: 'button' }, 'Start camera');
  const cameraStatus = h('p', { class: 'scan-camera-status', role: 'status' });
  const video = h('video', { playsinline: '', muted: '', 'aria-hidden': 'true' });
  video.muted = true;
  const viewfinder = h('div', { class: 'scan-viewfinder', hidden: '', 'aria-hidden': 'true' }, video);

  const input = h('input', {
    id: id + '-code',
    name: 'ticket-code',
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: 'false',
    enterkeyhint: 'go',
    'aria-describedby': id + '-hint',
  });
  const submit = h('button', { class: 'scan-action scan-submit', type: 'submit' }, 'Check in');
  const form = h('form', { class: 'scan-form', novalidate: '' },
    h('label', { for: input.id }, 'Ticket code'),
    h('p', { id: id + '-hint' }, 'Enter the ticket number or focus this field for a USB scanner with an Enter suffix.'),
    h('div', { class: 'scan-entry' }, input, submit));
  const result = h('div', { class: 'scan-result', role: 'status', 'aria-atomic': 'true' });
  const fast = h('input',{type:'checkbox'});
  const node = h('section', { class: 'scan-panel', 'aria-labelledby': title.id },
    title, h('p', {}, 'Scan the QR code on the ticket or enter its code below.'),
    h('label',{class:'scan-fast'},fast,'Keep scanning after each valid ticket'),
    h('div', { class: 'scan-camera' }, cameraButton, viewfinder, cameraStatus), form, result);

  const canvas = document.createElement('canvas');
  let context;
  let stream;
  let reader;
  let lastCode;
  let clearFrames = 0;
  const next = (request, delay=frameInterval) => {
    if (!disposed && request===cameraRequest && stream)
      frameTimer=setTimeout(()=>readFrame(request),delay);
  };
  let frameTimer;
  let cameraRequest = 0;
  let starting = false;
  let checking = false;
  let disposed = false;
  let canScanNext = false;

  function updateControls() {
    cameraButton.textContent = starting ? 'Cancel opening camera'
      : stream ? 'Stop camera' : canScanNext ? 'Scan next ticket' : 'Start camera';
    cameraButton.setAttribute('aria-disabled', String(checking && !stream));
    submit.setAttribute('aria-disabled', String(checking));
    input.readOnly = checking;
  }

  function stopCamera() {
    // Invalidating the request also covers a permission prompt that resolves later.
    cameraRequest++;
    starting = false;
    clearTimeout(frameTimer);
    reader?.terminate();
    reader=undefined;
    lastCode=undefined;
    clearFrames=0;
    const activeStream = stream;
    stream = undefined;
    activeStream?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    viewfinder.hidden = true;
    cameraStatus.textContent = '';
    canvas.width = 0;
    canvas.height = 0;
    updateControls();
  }

  function showResult(kind, heading, ...details) {
    result.dataset.state = kind;
    result.replaceChildren(h('strong', {}, heading), ...details);
  }

  async function checkCode(code, request) {
    if (disposed || checking) return;
    checking = true;
    canScanNext = true;
    const continuous = request!==undefined && fast.checked && stream;
    if (!continuous) stopCamera();
    else updateControls();
    input.value = '';
    input.removeAttribute('aria-invalid');
    showResult('pending', 'Checking ticket…');

    try {
      const { already, checkedAt, issued, checked } = await onCode(code);
      if (disposed) return;
      const time = new Date(checkedAt);
      const summary = h('p', {}, checked + ' of ' + issued + ' issued tickets checked in.');
      const timestamp = Number.isFinite(time.getTime())
        ? h('p', {}, already ? 'First check-in at ' : 'Checked in at ',
          h('time', { datetime: checkedAt }, time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })))
        : null;
      showResult(already ? 'duplicate' : 'success', already ? 'Already checked in' : 'Ticket checked in',
        timestamp, summary);
      if (continuous && request===cameraRequest) {
        if (already || !fast.checked) stopCamera();
        else {
          lastCode=code;
          clearFrames=0;
          cameraStatus.textContent='Ticket accepted. Present the next code.';
          next(request,850);
        }
      }
    } catch (error) {
      if (disposed) return;
      stopCamera();
      const detail = error instanceof Error && error.message ? error.message : 'Try again.';
      showResult('error', 'Could not check in ticket', h('p', {}, detail));
    } finally {
      checking = false;
      if (!disposed) updateControls();
    }
  }

  function readFrame(request) {
    if (disposed || request !== cameraRequest || !stream) return;
    if (document.hidden) {
      pauseCamera();
      return;
    }

    try {
      const { videoWidth, videoHeight } = video;
      if (video.readyState >= 2 && videoWidth && videoHeight) {
        const scale = Math.min(1, maxFrameEdge / Math.max(videoWidth, videoHeight));
        const width = Math.max(1, Math.round(videoWidth * scale));
        const height = Math.max(1, Math.round(videoHeight * scale));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        context.drawImage(video, 0, 0, width, height);
        const frame = context.getImageData(0, 0, width, height);
        if(reader) reader.postMessage({pixels:frame.data,width,height},[frame.data.buffer]);
        else decoded(request,globalThis.jsQR(frame.data,width,height)?.data);
        return;
      }
    } catch {
      stopCamera();
      cameraStatus.textContent = 'Could not read the camera. Try again or enter the code below.';
      return;
    }
    next(request);
  }

  function decoded(request, value) {
    if(disposed || request!==cameraRequest || !stream || checking)return;
    if(!value) {
      if(++clearFrames>=3) lastCode=undefined;
      return next(request);
    }
    clearFrames=0;
    const code=qrPattern.exec(value)?.[1];
    if(!code) {
      canScanNext=true;
      stopCamera();
      showResult('error','This is not an entry ticket.',h('p',{},'Use the QR code on the pass, not the registration link.'));
      return;
    }
    if(code===lastCode)return next(request);
    void checkCode(code,request);
  }

  async function fallbackReader(request) {
    if(disposed || request!==cameraRequest)return;
    reader?.terminate();
    reader=undefined;
    clearTimeout(frameTimer);
    try {
      await import('./vendor/jsQR.js');
      if(request===cameraRequest && !checking)next(request,250);
    } catch {
      if(request!==cameraRequest)return;
      stopCamera();
      cameraStatus.textContent='QR scanning unavailable. Use the ticket number.';
    }
  }

  async function startCamera() {
    if (disposed || checking || document.hidden) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraStatus.textContent = 'Camera scanning is unavailable here. Enter the code below.';
      return;
    }
    context ||= canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      cameraStatus.textContent = 'Camera scanning is unavailable here. Enter the code below.';
      return;
    }

    const request = ++cameraRequest;
    starting = true;
    updateControls();
    cameraStatus.textContent = 'Opening camera…';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      if (disposed || request !== cameraRequest || document.hidden) {
        nextStream.getTracks().forEach(track => track.stop());
        if (!disposed && request === cameraRequest) pauseCamera();
        return;
      }
      stream = nextStream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (request !== cameraRequest) return;
          stopCamera();
          cameraStatus.textContent = 'The camera stopped. Start it again or enter the code below.';
        }, { once: true });
      }
      video.srcObject = stream;
      viewfinder.hidden = false;
      await video.play();
      if (request !== cameraRequest) return;
      starting = false;
      updateControls();
      cameraStatus.textContent = 'Camera on. Centre the QR code inside the frame.';
      try {
        reader = new Worker(new URL('./qr-reader.js',import.meta.url));
        reader.onmessage = ({data})=>decoded(request,data);
        reader.onerror = ()=>void fallbackReader(request);
        readFrame(request);
      } catch { void fallbackReader(request); }
    } catch (error) {
      if (request !== cameraRequest) return;
      stopCamera();
      cameraStatus.textContent = cameraError(error);
    }
  }

  function pauseCamera() {
    if (!starting && !stream) return;
    stopCamera();
    cameraStatus.textContent = 'Camera off. Start it again when you are ready.';
  }

  function visibilityChanged() {
    if (document.hidden) pauseCamera();
  }

  cameraButton.addEventListener('click', () => {
    if (disposed || (checking && !stream)) return;
    if (starting || stream) pauseCamera();
    else void startCamera();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (disposed || checking) return;
    const value = input.value.trim().replace(/[\s-]/g,'').toLowerCase().replace(/^wz1:/,'WZ1:');
    const code = qrPattern.exec(value)?.[1] ?? (codePattern.test(value) ? value : null);
    if (code) {
      input.focus();
      void checkCode(code);
    } else {
      stopCamera();
      input.setAttribute('aria-invalid', 'true');
      showResult('error', 'Enter a valid ticket code.',
        h('p', {}, 'Use 32 characters containing only 0–9 and lowercase a–f, with or without WZ1:.'));
      input.focus();
    }
  });

  input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
  document.addEventListener('visibilitychange', visibilityChanged);
  window.addEventListener('pagehide', pauseCamera);

  return {
    node,
    dispose() {
      if (disposed) return;
      disposed = true;
      stopCamera();
      input.value = '';
      result.replaceChildren();
      document.removeEventListener('visibilitychange', visibilityChanged);
      window.removeEventListener('pagehide', pauseCamera);
    },
  };
}
