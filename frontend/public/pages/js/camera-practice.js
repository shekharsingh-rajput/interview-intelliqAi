// Lazy-loaded WebRTC camera practice module

let mediaStream = null;

export async function startCameraPractice() {
  const camWrap = document.getElementById('cameraBoxWrap');
  const video = document.getElementById('cameraFeed');
  if (!camWrap || !video) return;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camWrap.style.display = 'none';
    showToast('Webcam API is not supported in this browser', 'warning');
    return;
  }

  camWrap.style.display = 'block';
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = mediaStream;
  } catch (err) {
    console.warn('Camera not available:', err);
    camWrap.style.display = 'none';
    showToast('Camera not available or permission denied', 'warning');
  }
}

export function stopCameraPractice() {
  const video = document.getElementById('cameraFeed');
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
  if (video && video.srcObject) {
    video.srcObject.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
}
