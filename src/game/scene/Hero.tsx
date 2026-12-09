import { useAnimations, useGLTF } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import blasterModel from "@/assets/models/blaster.glb.asset.json";
import trooperModel from "@/assets/models/trooper.glb.asset.json";

import { SKINS } from "../data";
import { useGame } from "../store";

const HERO_HEIGHT = 1.95;
// The top joint is the neck, so the head adds this much to the joint span.
const HEAD_ALLOWANCE = 1.42;
const WEAPON_LENGTH = 0.8;
// Grip pose of the blaster relative to the right hand bone, found by eye.
const WEAPON_ROTATION: [number, number, number] = [0, 0, 0];
const WEAPON_OFFSET: [number, number, number] = [0, 0, 0];

function useTrooper() {
  const { scene, animations } = useGLTF(trooperModel.url);
  const built = useMemo(() => {
    const model = cloneSkinned(scene);
    const named = new Map<string, THREE.MeshStandardMaterial>();
    const copies = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      const source = child.material;
      if (!(source instanceof THREE.MeshStandardMaterial)) return;
      let copy = copies.get(source);
      if (!copy) {
        copy = source.clone();
        copy.roughness = 0.55;
        copy.metalness = 0.35;
        copies.set(source, copy);
        named.set(source.name, copy);
      }
      child.material = copy;
    });
    // Skinned meshes report their box in bind space, so measure the skeleton's joints instead.
    model.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    const joint = new THREE.Vector3();
    model.traverse((child) => {
      if (child instanceof THREE.Bone) box.expandByPoint(child.getWorldPosition(joint));
    });
    const scale = HERO_HEIGHT / Math.max((box.max.y - box.min.y) * HEAD_ALLOWANCE, 0.001);
    return { model, armor: named.get("Main"), frame: named.get("Grey"), scale, lift: -box.min.y * scale };
  }, [scene]);
  return { ...built, animations };
}

function useBlaster() {
  const { scene } = useGLTF(blasterModel.url);
  return useMemo(() => {
    const model = scene.clone(true);
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    const box = new THREE.Box3().setFromObject(model);
    const dims = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const scale = WEAPON_LENGTH / Math.max(dims.x, dims.y, dims.z, 0.001);
    model.scale.setScalar(scale);
    model.position.copy(centre).multiplyScalar(-scale);
    const grip = new THREE.Group();
    grip.add(model);
    grip.rotation.set(...WEAPON_ROTATION);
    grip.position.set(...WEAPON_OFFSET);
    const holder = new THREE.Group();
    holder.add(grip);
    return holder;
  }, [scene]);
}

export function Hero() {
  const root = useRef<THREE.Group>(null);
  const { model, armor, frame, scale, lift, animations } = useTrooper();
  const blaster = useBlaster();
  const { actions } = useAnimations(animations, root);
  const skin = useGame((s) => SKINS[s.skinIndex] ?? SKINS[0]);
  const setSceneReady = useGame((s) => s.setSceneReady);

  useLayoutEffect(() => {
    const hand = model.getObjectByName("Palm2R");
    if (!hand || !root.current) return;
    hand.add(blaster);
    root.current.updateWorldMatrix(true, true);
    const handScale = hand.getWorldScale(new THREE.Vector3());
    blaster.scale.setScalar(1 / Math.max(handScale.x, 0.0001));
    return () => {
      hand.remove(blaster);
    };
  }, [model, blaster]);

  useEffect(() => {
    const idle = actions["Idle"];
    idle?.reset().fadeIn(0.3).play();
    setSceneReady();
    return () => {
      idle?.fadeOut(0.2);
    };
  }, [actions, setSceneReady]);

  useEffect(() => {
    if (!skin) return;
    armor?.color.set(skin.armor);
    frame?.color.set(skin.frame);
  }, [skin, armor, frame]);

  return (
    <group ref={root} rotation-y={0.25}>
      <primitive object={model} scale={scale} position-y={lift} />
    </group>
  );
}

useGLTF.preload(trooperModel.url);
useGLTF.preload(blasterModel.url);
