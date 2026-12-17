import { M } from '../models.js';
import { on } from './options.js';

// Keep existing hooks (notably the road's detail, wet mask and roughness).
function extend(mat, tag, patch) {
  const compile = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    patch(shader);
  };
  mat.customProgramCacheKey = () => key + '-gfx-' + tag;
  mat.needsUpdate = true;
}

export function surfaces({ world, game }, reduced) {
  const sky = { value: world.skyline.material.map };
  const clock = { value: 0 },
    wet = { value: 0 },
    full = { value: 1 };
  if (on('road'))
    extend(world.roadMat, 'road', (s) => {
      Object.assign(s.uniforms, { gSky: sky, gWet: wet });
      s.fragmentShader =
        'uniform sampler2D gSky; uniform float gWet;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
      // Reflect the actual painted city horizon across the surface.
      // Use the road normal and its scrolling wet mask to break up the image.
      vec3 mirrorDir=reflect(-normalize(vViewPosition),normal);
      vec2 reflUV=clamp(vec2(.5,.44)+vec2(mirrorDir.x*.47,mirrorDir.y*.52),.015,.985);
      vec3 refl=texture2D(gSky,reflUV).rgb;
      float angle=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float puddle=smoothstep(.08,.72,wetK)*(.23+.77*gWet);
      float mask=puddle*(.19+.38*angle)*(1.-smoothstep(20.,56.,length(vViewPosition)));
      outgoingLight=mix(outgoingLight, refl*.93+outgoingLight*.35,mask);
      #include <opaque_fragment>`,
        );
    });

  const materials = new WeakSet();
  function polish(mat) {
    if (!mat?.isMeshStandardMaterial || materials.has(mat)) return;
    materials.add(mat);
    extend(mat, 'polish', (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eyeDir=normalize(vViewPosition);
        float grazing=1.-clamp(dot(eyeDir,normal),0.,1.);
        vec3 glint=reflect(-eyeDir,normal);
        float band=1.-smoothstep(.035,.16,abs(glint.y-.40-glint.x*.19));
        float varnish=clamp(.17+metalnessFactor*.61+(1.-roughnessFactor)*.44,0.,1.);
        outgoingLight+=varnish*(band*vec3(.26,.20,.115)+grazing*grazing*vec3(.10,.17,.235));
        #include <opaque_fragment>`,
      );
    });
  }
  if (on('polish'))
    for (const m of [M.chrome, M.glass, M.canopy, M.gold, M.puddle, ...M.coin10, ...M.coin50, ...M.coin100])
      polish(m);

  function breeze(mat, cloth) {
    if (!mat || materials.has(mat)) return;
    materials.add(mat);
    extend(mat, cloth ? 'cloth' : 'leaves', (s) => {
      s.uniforms.gClock = clock;
      s.vertexShader =
        'uniform float gClock;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 place=(modelMatrix*vec4(position,1.)).xyz;
        float sway=sin(gClock*2.6+place.x*.63+place.y*.8) + .38*sin(gClock*4.1+place.y*1.53);
        ${
          cloth
            ? 'transformed.z+=.045*sway*uv.x; transformed.y+=.023*sway*uv.y;'
            : 'transformed.x+=.13*sway*smoothstep(1.1,5.,place.y)/max(.01,length(modelMatrix[0].xyz));'
        }
      `,
        );
    });
  }
  if (!reduced && on('cloth')) for (const m of [M.flag, ...M.awnings]) breeze(m, true);
  const trees = new WeakSet();
  function foliage(collection) {
    if (!collection || trees.has(collection)) return;
    trees.add(collection);
    for (const key of ['tree', 'palm'])
      for (const obj of [].concat(collection[key] || []))
        obj?.traverse((node) => {
          if (node.isMesh) for (const mat of [].concat(node.material)) breeze(mat, false);
        });
  }
  let water, vehicle;
  return (time, max) => {
    clock.value = time;
    wet.value = game.rain ? 1 : 0.18;
    full.value = max ? 1 : 0;
    sky.value = world.skyline.material.map;
    if (on('polish') && vehicle !== game.tuk.userData.model) {
      vehicle = game.tuk.userData.model;
      vehicle?.traverse((node) => {
        if (node.isMesh) for (const mat of [].concat(node.material)) polish(mat);
      });
    }
    if (!reduced && on('leaves')) {
      foliage(world.props);
      foliage(world.seaProps);
    }
    if (world.seaMat && world.seaMat !== water && (on('water') || on('foam'))) {
      water = world.seaMat;
      extend(water, 'sea', (s) => {
        s.uniforms.gSky = sky;
        s.uniforms.gFull = full;
        s.fragmentShader =
          'uniform sampler2D gSky; uniform float gFull;\n' +
          s.fragmentShader.replace(
            'col = mix(col, uFar',
            `
          ${
            on('water')
              ? `
            vec3 mirror=reflect(-V,N);
            vec2 uvSky=clamp(vec2(.5,.48)+mirror.xy*vec2(.43,.38),.01,.99);
            vec3 env=texture2D(gSky,uvSky).rgb;
            float k=(.09+.38*fres)*(1.-smoothstep(40.,115.,vD));
            col=mix(col,env*.8+uShallow*.4,k);
            col+=vec3(.035,.11,.12)*max(0.,vH*3.)*near;
          `
              : ''
          }
          ${
            on('foam')
              ? `
            float edge=smoothstep(.11,.23,cr)*(1.-smoothstep(.23,.29,cr));
            float lace=smoothstep(.36,.64,sv+.11*s0+.1*gFull*(rx-rz));
            col=mix(col,vec3(.81,1.,.99),.76*edge*lace*(1.-smoothstep(22.,68.,vD)));
          `
              : ''
          }
          col = mix(col, uFar`,
          );
      });
    }
  };
}
