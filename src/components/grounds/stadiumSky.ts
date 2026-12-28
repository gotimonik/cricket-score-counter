// Sky and daylight around a stadium model, the same in the tour and in the
// fielding view.
import * as THREE from "three";

export const DAY = {
  sun: "#fff0d6",
  sunStrength: 2.5,
  air: "#eef3fb",
  ground: "#cdbfa8",
  airStrength: 1.75,
};

/** A dome with the sky on it. `material.uniforms.night` goes from 0 to 1. */
export const makeSky = () => {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { night: { value: 0 } },
    vertexShader: "varying vec3 way; void main(){ way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec3 way; uniform float night;
      void main(){
        float h = clamp(normalize(way).y, 0.0, 1.0);
        vec3 day = mix(vec3(0.925, 0.890, 0.835), vec3(0.58, 0.745, 0.88), smoothstep(0.02, 0.6, h));
        vec3 dark = mix(vec3(0.105, 0.135, 0.205), vec3(0.018, 0.03, 0.075), smoothstep(0.0, 0.5, h));
        gl_FragColor = vec4(mix(day, dark, night), 1.0);
      }`,
  });
  return { dome: new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 24), material), material };
};

/** Puts the sun where it lights this ground best, with shadows over all of it. */
export const placeSun = (sun: THREE.DirectionalLight, angle: number, reach: number, shadowSize: number) => {
  const spread = Math.max(330, reach * 1.35);
  sun.position.set(Math.sin(angle) * spread * 0.95, spread, -Math.cos(angle) * spread * 0.95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -spread, right: spread, top: spread, bottom: -spread, near: 60, far: spread * 2.8 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.5;
};
