import * as THREE from 'three';

/** Sol bajo del oeste: luz de tarde que ilumina a Goliat de frente cuando David lo mira. */
export const SUN = new THREE.Vector3(-0.62, 0.36, 0.42).normalize();

export interface SunRig {
  /** Hacia dónde está el sol (para la toma del título). */
  dir: THREE.Vector3;
  place(x: number, z: number): void;
}

/** Hora del día de cada mapa: dirección del sol y colores del cielo. */
export interface SkyOpts {
  sun?: THREE.Vector3;
  top?: string;
  mid?: string;
  horizon?: string;
  fog?: string;
  sunColor?: string;
  light?: number;
}

/** Mañana temprano: sol bajo del este y cielo más frío. */
export const MANANA: SkyOpts = { sun: new THREE.Vector3(0.55, 0.32, -0.6).normalize(), top: '#4f86c6', mid: '#bcd3e2', horizon: '#f5dcb6', fog: '#e6dccb', sunColor: '#fff1d6', light: 1.55 };
/** Madrugada: el sol recién sale por el este, detrás de David cuando baja hacia Ela. */
export const AMANECER: SkyOpts = { sun: new THREE.Vector3(0.22, 0.16, 0.96).normalize(), top: '#3e5f92', mid: '#c4b8c6', horizon: '#f4b88a', fog: '#dcc6b4', sunColor: '#ffd4a3', light: 1.35 };
/** Atardecer: sol casi en el horizonte y luz anaranjada. */
export const ATARDECER: SkyOpts = { sun: new THREE.Vector3(-0.7, 0.22, 0.35).normalize(), top: '#4a6fa5', mid: '#d6b7a0', horizon: '#f2a865', fog: '#e3b98d', sunColor: '#ffc98a', light: 1.5 };

export function createSky(scene: THREE.Scene, lowEnd: boolean, o: SkyOpts = {}): SunRig {
  const SUN_DIR = o.sun ?? SUN;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(o.top ?? '#5d8cc0') },
        mid: { value: new THREE.Color(o.mid ?? '#b9cfdc') },
        hor: { value: new THREE.Color(o.horizon ?? '#f3cf98') },
        sunDir: { value: SUN_DIR },
        sunCol: { value: new THREE.Color(o.sunColor ?? '#fff0cc') },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
void main(){
  float y = vP.y;
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, y));
  c = mix(c, top, smoothstep(0.2, 0.75, y));
  float s = max(dot(normalize(vP), sunDir), 0.0);
  c += sunCol * (pow(s, 900.0) * 2.0 + pow(s, 14.0) * 0.28);
  c = mix(hor * 0.95, c, smoothstep(-0.08, 0.02, y));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
    }),
  );
  scene.add(sky);
  scene.fog = new THREE.Fog(o.fog ?? '#e8cfa2', 75, 270);

  // three.js usa unidades físicas: las intensidades van multiplicadas por π respecto del prototipo.
  // La luz de cielo toma un poco del color del cielo de esa hora: más fría a la mañana, más cálida al atardecer.
  const skyTint = new THREE.Color('#cfe0ef').lerp(new THREE.Color(o.mid ?? '#cfe0ef'), 0.35);
  scene.add(new THREE.HemisphereLight(skyTint, '#7d6c46', 0.62 * Math.PI));
  const sun = new THREE.DirectionalLight(o.sunColor ?? '#ffdcaa', (o.light ?? 1.7) * Math.PI);
  sun.castShadow = true;
  const size = lowEnd ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 180 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // Montes lejanos en la bruma: dos anillos de cerros que tapan el borde del mapa contra el cielo. Siguen a David,
  // como el sol, para estar siempre en el horizonte. Sin luz ni niebla: el color ya es el de la distancia.
  const fogC = new THREE.Color(o.fog ?? '#e8cfa2'), haze = new THREE.Color('#6f7a8c');
  const far = ridge(420, 30, 70, fogC.clone().lerp(haze, 0.16));
  const near = ridge(330, 14, 42, fogC.clone().lerp(haze, 0.3));
  scene.add(far, near);

  return {
    dir: SUN_DIR,
    // La sombra sigue al jugador para gastar el mapa de sombras solo donde se ve.
    place(x, z) {
      sun.position.set(x + SUN_DIR.x * 90, SUN_DIR.y * 90, z + SUN_DIR.z * 90);
      sun.target.position.set(x, 0, z);
      far.position.set(x, 0, z);
      near.position.set(x, 0, z);
    },
  };
}

/** Anillo de cerros de radio `r`, con la cresta entre `lo` y `hi` metros de alto: una sola malla, sin luz. */
function ridge(r: number, lo: number, hi: number, color: THREE.Color): THREE.Mesh {
  const N = 120, pos: number[] = [], idx: number[] = [];
  const ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    // Suma de ondas que cierran la vuelta (frecuencias enteras), para que el anillo no tenga costura.
    const k = 0.5 + 0.28 * Math.sin(a * 3 + ph[0]) + 0.15 * Math.sin(a * 7 + ph[1]) + 0.07 * Math.sin(a * 17 + ph[2]);
    const h = lo + (hi - lo) * Math.min(1, Math.max(0, k));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.push(x, -40, z, x, h, z);
    if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, fog: false, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  return m;
}
