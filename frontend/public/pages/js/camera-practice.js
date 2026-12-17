// Lazy-loaded WebRTC camera practice module

let mediaStream = null;

export async function startCameraPractice() {
  const aside = document.getElementById('cameraAside');
  const video = document.getElementById('cameraFeed');
  if (!aside || !video) return;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    aside.style.display = 'none';
    showToast('Webcam API is not supported in this browser', 'warning');
    return;
  }

  aside.style.display = 'flex';
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    video.srcObject = mediaStream;
  } catch (err) {
    console.warn('Camera not available:', err);
    aside.style.display = 'none';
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
