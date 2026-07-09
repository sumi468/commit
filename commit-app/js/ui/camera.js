/**
 * camera.js
 * ------------------------------------------------------------
 * アプリ内カメラでの撮影を制御する。
 * 要件「アルバムから選択は禁止」を満たすため、
 * 1. まず getUserMedia でカメラ映像を直接ストリーム表示し、
 *    画面内のシャッターボタンでCanvasにキャプチャする
 *    (この方式ならOS標準の「写真/カメラ」選択ダイアログ自体が
 *    出ないため、アルバム選択の入り込む余地がない)
 * 2. getUserMedia が使えない環境向けのフォールバックとしてのみ
 *    <input type="file" capture> を使うが、ここでも
 *    capture 属性によりカメラ起動を強制し、ギャラリーの選択肢を
 *    可能な限り排除する。
 * ------------------------------------------------------------
 */

let mediaStream = null;

/**
 * カメラ画面を開き、映像ストリームを<video>にアタッチする。
 * @param {HTMLVideoElement} videoEl
 * @returns {Promise<boolean>} 起動に成功したか
 */
export async function startCameraStream(videoEl) {
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    videoEl.srcObject = mediaStream;
    await videoEl.play();
    return true;
  } catch (err) {
    console.warn("[camera] getUserMedia失敗、フォールバックを使用します", err);
    return false;
  }
}

/** カメラストリームを停止する(画面遷移時に必ず呼ぶこと) */
export function stopCameraStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
}

/**
 * <video>の現在のフレームをJPEG Blobとしてキャプチャする。
 * 長辺1280pxを上限に縮小し、アップロードサイズを抑える。
 */
export function captureFrame(videoEl) {
  const MAX_SIZE = 1280;
  const scale = Math.min(1, MAX_SIZE / Math.max(videoEl.videoWidth, videoEl.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = videoEl.videoWidth * scale;
  canvas.height = videoEl.videoHeight * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve({ blob, dataUrl: canvas.toDataURL("image/jpeg", 0.85) }),
      "image/jpeg",
      0.85
    );
  });
}

/**
 * getUserMediaが使えない端末向けのフォールバック用<input>を生成する。
 * capture属性を指定することでカメラ起動を促し、
 * ギャラリー選択画面が前面に出ないようにする。
 */
export function createFallbackCameraInput(onFile) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.capture = "environment";
  input.style.display = "none";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) onFile(file);
    input.remove();
  });
  document.body.appendChild(input);
  return input;
}
