// Komposisi Remotion: satu kanvas WebGL2, digambar sinkron per frame. Tanpa teks, tanpa audio.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Stage } from "./persimpangan/stage";

export const Persimpangan: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  // devicePixelRatio mengikuti --scale; ukuran buffer kanvas = WIDTH * dpr
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const W = Math.round(width * dpr);
  const H = Math.round(height * dpr);

  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    if (!stageRef.current || stageRef.current.W !== W || stageRef.current.H !== H) {
      // konteks lama dilepas lewat kanvas baru bila ukuran berubah
      stageRef.current = new Stage(cv, W, H, 2, 4);
    }
    stageRef.current.draw(frame);
  }, [frame, W, H]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%", display: "block" }} />
    </AbsoluteFill>
  );
};
