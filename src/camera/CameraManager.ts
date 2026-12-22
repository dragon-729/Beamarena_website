export class CameraManager {
  private stream: MediaStream | null = null;
  constructor(private video: HTMLVideoElement) {}
  async start(hd = false): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera needs HTTPS and a supported browser.');
    this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: hd ? 1280 : 640 }, height: { ideal: hd ? 720 : 480 } } });
    this.stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (!document.hidden) void this.start(hd).catch(() => {}); });
    this.video.srcObject = this.stream;
    await this.video.play();
  }
  stop(): void { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; }
}
