import { Color, DepthTexture, Vector2, Vector3, UnsignedIntType } from 'three';
import { on } from './options.js';

// Shadow and highlight multipliers, in scene-linear space. The street and
// water routes share a family, with cooler highlights on the water.
const looks = {
  bkk: [0.9, 0.99, 1.16, 1.14, 1.03, 0.92],
  cnx: [0.81, 1.1, 1.04, 1.14, 1.07, 0.85],
  hkt: [0.92, 0.98, 1.21, 1.17, 0.96, 0.95],
  usm: [0.76, 1.08, 1.2, 1.12, 1.04, 0.94],
  kpg: [1.09, 0.87, 1.23, 1.2, 1.01, 0.84],
  pty: [0.95, 0.94, 1.23, 1.17, 0.96, 1.06],
};

// Extend the existing grading pass. No blur pyramid or additional colour
// target. The render pass writes to rt2 and the two final passes swap twice.
export function finish({ grade, composer, game, atmo }, max, reduced) {
  const dof = max && on('dof');
  const blur = max && !reduced && on('motion');
  const rays = on('rays');
  const look = on('grade');
  if (!dof && !blur && !rays && !look) return () => {};
  const u = grade.uniforms;
  u.cool = { value: new Vector3(1, 1, 1) };
  u.hot = { value: new Vector3(1, 1, 1) };
  u.rayTint = { value: new Color(0) };
  u.gTime = { value: 0 };
  u.stepUV = { value: new Vector2() };
  u.gMotion = { value: 0 };
  u.gMax = { value: max ? 1 : 0 };
  if (dof) {
    const target = composer.readBuffer;
    target.depthTexture = new DepthTexture(target.width, target.height, UnsignedIntType);
    u.zScene = { value: target.depthTexture };
    u.zRange = { value: new Vector2() };
  }
  grade.material.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      `
      uniform vec3 cool,hot,rayTint;
      uniform vec2 stepUV;
      uniform float gMotion,gTime,gMax;
      ${dof ? 'uniform sampler2D zScene; uniform vec2 zRange;' : ''}
    ` +
      shader.fragmentShader
        .replace(
          'float l = dot',
          `
      // Keep the whole central corridor and its vanishing point sharp.
      vec2 delta = vUv-vec2(.5,.61);
      float sides = smoothstep(.295,.485,abs(delta.x));
      ${
        dof
          ? `
        if(gMax>.5 && (sides>0. || vUv.y>.77)) {
          float z = texture2D(zScene,vUv).x;
          float depth = zRange.x*zRange.y / (zRange.y-z*(zRange.y-zRange.x));
          float coc = smoothstep(24.,85.,depth)*max(sides,smoothstep(.77,.96,vUv.y));
          vec2 r = stepUV * 1.65 * coc;
          vec3 soft = texture2D(tDiffuse,vUv+r).rgb + texture2D(tDiffuse,vUv-r).rgb
            + texture2D(tDiffuse,vUv+vec2(r.x,-r.y)).rgb + texture2D(tDiffuse,vUv-vec2(r.x,-r.y)).rgb;
          c = mix(c,soft*.25,.48*coc);
        }`
          : ''
      }
      ${
        blur
          ? `
        float motion = sides*gMotion*gMax*(1.-smoothstep(.73,.9,vUv.y));
        if(motion>.01) {
          vec2 streak=delta*motion*.036;
          vec3 trail=texture2D(tDiffuse,vUv-streak).rgb+texture2D(tDiffuse,vUv-streak*.5).rgb;
          c=mix(c,trail*.5,.39*motion);
        }`
          : ''
      }
      float l = dot`,
        )
        .replace(
          'gl_FragColor =',
          `
      ${
        look
          ? `
        c *= mix(cool,hot,smoothstep(.055,.86,l));
        c += vec3(.003,.004,.011)*(1.-smoothstep(.01,.14,l));
      `
          : ''
      }
      ${
        rays
          ? `
        // Soft shafts from the upper right. Bright sky gets the broad
        // penumbra, dark architecture occludes most of the shaft.
        float high = smoothstep(.61,.96,vUv.y);
        float axis = (vUv.x-.82)/max(.3,1.4-vUv.y);
        float fan = .5+.5*sin(17.*axis+gTime*.23+sin(32.*axis));
        fan *= fan*(.64+.36*cos(46.*axis-gTime*.17));
        c += rayTint * high * (.15+.85*fan) * (.12+smoothstep(.04,.65,l))
          * (1.-smoothstep(.35,1.8,abs(axis)));
      `
          : ''
      }
      gl_FragColor =`,
        );
  };
  return (time, full) => {
    const id = game.cityId || 'bkk';
    const palette = looks[id.slice(0, 3)] || looks.bkk;
    u.cool.value.fromArray(palette);
    u.hot.value.fromArray(palette, 3);
    if (game.sea) {
      u.hot.value.x *= 0.93;
      u.hot.value.z *= 1.1;
    }
    u.gMax.value = full ? 1 : 0;
    u.gMotion.value = Math.min(1, Math.max(0, (game.speed - 23) / 20));
    u.gTime.value = reduced ? 0 : time;
    u.rayTint.value
      .copy(atmo.cur.sun)
      .multiplyScalar((game.rain ? 0.07 : 0.38) * (1 - atmo.cur.night * 0.95));
    u.stepUV.value.set(1 / composer.readBuffer.width, 1 / composer.readBuffer.height);
    if (dof) u.zRange.value.set(game.camera.near, game.camera.far);
  };
}
