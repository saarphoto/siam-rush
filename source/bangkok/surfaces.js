import * as T from 'three';
import { curve, world, renderer, camera, assets, skyTexture, clock, enabled, quality, air } from './scene.js';

const mirror = new T.PerspectiveCamera();
const reflection = new T.WebGLRenderTarget(1, 1, { depthBuffer: true });
const reflect = enabled('reflections'),
  wet = enabled('wet');
const location = new T.Vector3();
const point = new T.Vector3();
const uniforms = {
  time: clock,
  stretch: quality,
  roadNoise: { value: null },
  glass: { value: reflection.texture },
  sky: skyTexture,
  vehicle: { value: location },
};

function mat(vertexShader, fragmentShader, opts = {}) {
  return new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...opts });
}

function horizon() {
  // Raise the illustrated skyline over the horizon. Soft sun, thin clouds,
  // silhouettes, and a much cooler zenith frame the roofs in portrait.
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    mat(
      `
 varying vec3 ray;
 void main(){
  ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
 }`,
      `
 varying vec3 ray;uniform sampler2D sky;
   #ifdef FULL_RIDE
   uniform float dusk;
   #endif
 void main(){
   vec3 v=normalize(ray);
   vec2 uv=vec2(.49+atan(v.x,-v.z)*.53,.48+.775*v.y);
   vec3 base=texture2D(sky,clamp(uv,.002,.998)).rgb;
   #ifdef FULL_RIDE
   base=mix(base,base*vec3(.48,.42,.78)+vec3(.016,.008,.064),dusk);
   #endif
   base=mix(base,vec3(.21,.13,.46),smoothstep(.43,.72,v.y));
   float glow=distance(v,normalize(vec3(.16,.214,-1.)));
   ${
     enabled('sun')
       ? `
   vec2 delta=v.xy-vec2(.155,.207);
   float angle=atan(delta.y,delta.x);
   float rays=pow(.5+.5*cos(angle*14.+2.*sin(7.*angle)),5.);
   base+=vec3(1.,.53,.07)*(.54+.185*rays)*exp(-6.*glow);`
       : ''
   }
   ${enabled('sun') ? 'base=mix(base,vec3(1.,.975,.749),1.-smoothstep(.058,.061,glow));' : ''}
   gl_FragColor=vec4(base,1.);
 }`,
      { depthWrite: false },
    ),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  world.add(sky);
}

const groundVertex = `
 varying vec3 P;varying vec2 u;varying vec4 ndc;
 void main(){
    P=position;u=uv;
    gl_Position=ndc=projectionMatrix*viewMatrix*vec4(position,1.);
 }`;
const common = `
 uniform sampler2D roadNoise,glass;
   #ifdef FULL_RIDE
   uniform float travelled,clarity;
   #endif
 uniform float time,stretch;
 uniform vec3 vehicle;
 varying vec3 P;varying vec2 u;varying vec4 ndc;
 ${air}
 float grit(vec2 p){return texture2D(roadNoise,p).r;}
 vec3 mirrored(vec2 jitter,float r){
   vec2 uv=vec2(.5)+vec2(.5,-.5)*ndc.xy/ndc.w+jitter;
   vec3 col=texture2D(glass,uv).rgb;
   if(stretch>.5) {
     col=col*.5+.25*(texture2D(glass,uv+vec2(.001,r)).rgb+texture2D(glass,uv-vec2(.001,r)).rgb);
   }
   return col;
 }
 float stripe(float n,float w,float border){return 1.-smoothstep(w-border,w+border,abs(n));}
`;

function road() {
  const geometry = new T.PlaneGeometry(7.85, 350, 1, 350);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = p.getY(i) + 145;
    p.setXYZ(i, p.getX(i) + curve(d), 0, -d);
  }
  const mesh = new T.Mesh(
    geometry,
    mat(
      groundVertex,
      common +
        `
 void main(){
   float d=-P.z;
   #ifdef FULL_RIDE
   d+=travelled;
   #endif
   float x=(u.x-.5)*7.85;
   float ax=abs(x);
   float depth=length(cameraPosition-P);
   vec2 uv=vec2(x,d);
   float grain=grit(uv*.36);
   float line=grit(uv*vec2(.31,1.56))-.235;
   float blemish=grit(uv*vec2(.108,.047));
   float rough=smoothstep(.177,.294,blemish+line*.18);
   float dash=stripe(ax-1.15,.048,.013)*stripe(mod(d,5.6)-2.8,1.035,.04);
   float yellow=stripe(ax-3.48,.047,.014)+stripe(ax-3.64,.031,.013);
   float crosswalk=0.;
   for(int i=0;i<3;i++){
     float crossZ=abs(d-(i==0?36.:i==1?88.:235.));
     crosswalk+=stripe(crossZ,1.01,.02)*stripe(mod(x+.36,.72)-.36,.221,.02)*(1.-step(3.4,ax));
   }
   float paint=max(dash,crosswalk*.85)*(1.-smoothstep(30.,84.,depth));
   vec3 asphalt=vec3(.104,.085,.199)+grain*vec3(.26,.23,.28);
   asphalt+=vec3(.083,.036,.021)*rough;
   vec3 base=mix(asphalt,vec3(.89,.88,.96),paint*.79);
   base=mix(base,vec3(1.,.676,.212),yellow*.9);
   base+=.6*(grain-.219);
   float shine=.0;
   ${
     wet
       ? `
     float k=smoothstep(.16,.27,blemish);
     vec2 offset=vec2(line*.042,(line+.26*(grain-.22))*.15)*(.45+.81*k);
     shine=clamp(.36+.38*smoothstep(4.,26.,depth)+.11*k,.0,.79);
     vec3 reflections=${reflect ? 'mirrored(offset,.006+rough*.008)' : 'vec3(.145,.134,.245)'};
     reflections=reflections*(.45+reflections*.81);
     base=mix(base,reflections,shine*(1.-paint*.67-yellow*.45));
   #ifdef FULL_RIDE
   base=mix(base,mix(asphalt,vec3(.97,.97,.98),paint*.93),clarity*(.39+.26*paint)*(1.-smoothstep(3.08,3.46,ax)));
   #endif
     float strips=pow(max(0.,1.-abs(ax-2.71)*.92),2.);
     base+=strips*(.5+rough)*(.14+.1*cos(.78*d+x))*mix(vec3(.03,.48,1.),vec3(1.,.105,.12),.5+.5*sin(d*.31+x*.78));
   `
       : ''
   }
   base*=1.-.23*smoothstep(3.06,3.89,ax);
   // Two rear light streaks and a soft, grounded contact patch.
   vec2 local=P.xz-vehicle.xz;
   float rear=stripe(abs(local.x)-.48,.09,.244);
   float energy=(1.-smoothstep(1.,5.55,local.y))*smoothstep(.37,1.,local.y);
   ${enabled('tail') ? 'base+=vec3(.82,.041,.075)*energy*(.22+rear)*(.52+line)*max(.0,1.-abs(local.x)*.72);' : ''}
   float penumbra=length(local*vec2(1.02,.526));
   base*=1.-(.78-.3*clamp(vehicle.y,0.,1.))* (1.-smoothstep(.43,1.04,penumbra));
   base+=vec3(.08,.29,.48)*max(0.,1.-penumbra)*.624;
   gl_FragColor=vec4(haze(base,depth),1.);
 }
 `,
      { side: T.DoubleSide },
    ),
  );
  mesh.layers.set(1);
  world.add(mesh);
}
function water() {
  const plane = new T.PlaneGeometry(350, 360);
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, -0.51, -181);
  const mesh = new T.Mesh(
    plane,
    mat(
      groundVertex,
      common +
        `
 void main(){
   vec2 p=P.xz;
   float a=grit(vec2(p.x*.035,p.y*.156)+vec2(.014,.025)*time);
   float b=grit(vec2(p.x*.105,p.y*.86)-vec2(.031,.041)*time);
   float d=length(cameraPosition-P);
   vec2 ripple=vec2((a-.24)*.086,(b+a-.445)*.16);
   vec3 water=mix(vec3(.019,.28,.39),vec3(.095,.68,.74),a);
   ${reflect ? 'water=mix(water,mirrored(ripple,.004),.65);' : ''}
   water+=vec3(1.,.665,.25)*smoothstep(.578,.707,a+b);
   gl_FragColor=vec4(haze(water,d),1.);
 }`,
    ),
  );
  mesh.layers.set(1);
  world.add(mesh);
}
export function surfaces() {
  const noise = new T.Texture(assets.asphalt);
  noise.needsUpdate = true;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  uniforms.roadNoise.value = noise;
  camera.layers.enable(1);
  camera.layers.enable(2);
  horizon();
  road();
  water();
}
export function resizeReflection(width, height, max) {
  if (!reflect) return;
  const scale = Math.min(1, (max ? 320 : 164) / width, (max ? 620 : 330) / height);
  reflection.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
}
// The reflected camera sees only layer zero. The tilted horizon and sky
// project into the exact same columns as the primary view, even in turns.
export function draw(vehicle) {
  location.copy(vehicle.position);
  if (reflect) {
    mirror.copy(camera);
    mirror.layers.set(0);
    if (vehicle.userData.streetMirror) mirror.layers.enable(3);
    if (quality.value) mirror.layers.enable(2);
    mirror.position.y *= -1;
    camera.getWorldDirection(point);
    point.y *= -1;
    mirror.up.copy(camera.up);
    mirror.up.x *= -1;
    mirror.lookAt(point.add(mirror.position));
    renderer.setRenderTarget(reflection);
    renderer.render(world, mirror);
    renderer.setRenderTarget(null);
  }
  renderer.render(world, camera);
}
