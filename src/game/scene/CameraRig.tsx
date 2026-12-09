import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import { useGame } from "../store";

const FOLLOW = 1.8;

/** Slow cinematic drift: a low side angle on the title screen, a gentle orbit in the lobby. */
export function CameraRig() {
  const look = useRef(new THREE.Vector3(-2.2, 1.5, 0));
  const wantPos = useRef(new THREE.Vector3());
  const wantLook = useRef(new THREE.Vector3());

  useFrame(({ camera, clock, size }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const portrait = size.width < size.height;
    const reach = portrait ? 1.55 : 1;
    if (useGame.getState().screen === "title") {
      wantPos.current.set(
        (portrait ? -0.2 : -1.5) + Math.sin(t * 0.13) * (portrait ? 0.35 : 0.7),
        1.2 + Math.sin(t * 0.21) * 0.08,
        7 * reach,
      );
      wantLook.current.set(portrait ? 0 : -2.2, portrait ? 1.9 : 1.5, 0);
    } else {
      const angle = Math.sin(t * 0.16) * 0.34;
      const radius = 5.5 * reach;
      wantPos.current.set(Math.sin(angle) * radius, 1.45, Math.cos(angle) * radius);
      wantLook.current.set(0, portrait ? 1.0 : 1.05, 0);
    }
    const k = 1 - Math.exp(-FOLLOW * dt);
    camera.position.lerp(wantPos.current, k);
    look.current.lerp(wantLook.current, k);
    camera.lookAt(look.current);
  });
  return null;
}
