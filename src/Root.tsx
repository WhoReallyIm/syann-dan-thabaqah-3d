import React from "react";
import { Composition } from "remotion";
import { Persimpangan } from "./Persimpangan";
import { TOTAL_FRAMES } from "./persimpangan/shots";

export const RemotionRoot: React.FC = () => (
  <Composition id="Persimpangan" component={Persimpangan} durationInFrames={TOTAL_FRAMES} fps={30} width={1080} height={1920} />
);
