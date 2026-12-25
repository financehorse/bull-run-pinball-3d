import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, PointLight, Points, ShaderMaterial, type Scene } from 'three';

const MAX = 840;

/** Sparks and light flashes. Everything is allocated once and reused, so play never creates garbage. */
export class Effects {
  points: Points<BufferGeometry, ShaderMaterial>;
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 3); private size = new Float32Array(MAX);
  /** Height of the floor each spark lands on. */
  private ground = new Float32Array(MAX);
  private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private span = new Float32Array(MAX); private base = new Float32Array(MAX);
  private next = 0; private live = 0;
  private lights: PointLight[] = []; private li = 0;
  private c = new Color();
  /** Scales how many sparks each burst throws. */
  amount = 1;
  shake = 0; shakeX = 0; shakeY = 0;

  constructor(scene: Scene) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new BufferAttribute(this.col, 3));
    geo.setAttribute('size', new BufferAttribute(this.size, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true, uniforms: { scale: { value: 1000 } },
      vertexShader: 'attribute float size; uniform float scale; varying vec3 vC; void main(){ vC=color; vec4 p=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(64.0,size*scale/-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=max(0.0,1.0-d); gl_FragColor=vec4(vC*a*a*2.2,a); }',
    });
    this.points = new Points(geo, mat); this.points.frustumCulled = false; scene.add(this.points);
    for (let i = 0; i < 3; i++) { const l = new PointLight(0xffffff, 0, 34, 1.6); l.position.set(0, 6, 0); this.lights.push(l); scene.add(l); }
  }
  burst(x: number, y: number, z: number, color: string, n: number, speed: number, up = 0.6, ground = 0): void {
    this.c.set(color); n = Math.round(n * this.amount);
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (k + 1) % MAX;
      const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.75);
      this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
      this.ground[k] = ground;
      this.vel[k * 3] = Math.cos(a) * s; this.vel[k * 3 + 1] = s * up * Math.random(); this.vel[k * 3 + 2] = Math.sin(a) * s;
      this.span[k] = this.life[k] = 0.25 + Math.random() * 0.4; this.base[k] = 0.5 + Math.random() * 0.6;
      this.col[k * 3] = this.c.r; this.col[k * 3 + 1] = this.c.g; this.col[k * 3 + 2] = this.c.b;
    }
    this.live = 1;
  }
  flash(x: number, y: number, z: number, color: string, power: number): void {
    const l = this.lights[this.li]; this.li = (this.li + 1) % this.lights.length;
    l.position.set(x, y, z); l.color.set(color); l.intensity = power;
  }
  kick(v: number): void { this.shake = Math.min(1, this.shake + v); }
  update(dt: number, shakeScale: number): void {
    for (const l of this.lights) l.intensity = l.intensity < 1 ? 0 : l.intensity * Math.exp(-dt * 11);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    const m = this.shake * this.shake * 0.9 * shakeScale, t = performance.now() * 0.001;
    this.shakeX = Math.sin(t * 71) * m; this.shakeY = Math.sin(t * 93 + 1.3) * m;
    if (!this.live) return;
    let any = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      any = 1; this.life[i] -= dt;
      const j = i * 3, d = Math.exp(-dt * 2.4);
      this.vel[j] *= d; this.vel[j + 2] *= d; this.vel[j + 1] -= 60 * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] = Math.max(this.ground[i] + 0.15, this.pos[j + 1] + this.vel[j + 1] * dt); this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[i] = this.base[i] * Math.max(0, this.life[i] / this.span[i]);
    }
    this.live = any;
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = true;
  }
}
