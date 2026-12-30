import { useCallback, useEffect, useRef, useState } from "react";

type Camera = "off" | "starting" | "on" | "blocked" | "missing";

/** Runs the back camera and reads QR codes from it. Pictures never leave the phone. */
export function useScanner(onCode: (code: string) => void, paused: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const latest = useRef({ onCode, paused });
  const [camera, setCamera] = useState<Camera>("off");
  const [torch, setTorch] = useState<"none" | "off" | "on">("none");

  useEffect(() => {
    latest.current = { onCode, paused };
  });

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("missing");
      return;
    }
    setCamera("starting");
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
      // The page may have closed while the browser was asking.
      if (!video.current) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = next;
      video.current.srcObject = next;
      await video.current.play();
      const abilities = next.getVideoTracks()[0].getCapabilities?.() as { torch?: boolean } | undefined;
      setTorch(abilities?.torch ? "off" : "none");
      setCamera("on");
    } catch (error) {
      setCamera(error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" : "missing");
    }
  }, []);

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), []);

  useEffect(() => {
    if (camera !== "on") return;
    let active = true;
    let timer = 0;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    async function watch() {
      const { default: jsQR } = await import("jsqr");
      const look = () => {
        if (!active) return;
        const source = video.current;
        if (source && context && source.videoWidth && !latest.current.paused) {
          const scale = Math.min(1, 640 / source.videoWidth);
          canvas.width = Math.round(source.videoWidth * scale);
          canvas.height = Math.round(source.videoHeight * scale);
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
          const picture = context.getImageData(0, 0, canvas.width, canvas.height);
          const found = jsQR(picture.data, picture.width, picture.height, { inversionAttempts: "dontInvert" });
          if (found?.data) latest.current.onCode(found.data);
        }
        timer = window.setTimeout(look, 150);
      };
      look();
    }
    void watch();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [camera]);

  async function toggleTorch() {
    const next = torch === "on" ? "off" : "on";
    try {
      await stream.current?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: next === "on" } as MediaTrackConstraintSet] });
      setTorch(next);
    } catch {
      setTorch("none");
    }
  }

  return { video, camera, start, torch, toggleTorch };
}
