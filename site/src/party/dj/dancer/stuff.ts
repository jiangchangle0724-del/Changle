/**
 * What she's made of, as light meets it (Dec 22; three.js materials with their light worked out our own way): skin the
 * light goes into and comes out of redder; eyes with the iris behind the cornea; hair that shines in rings; and the
 * clothes' cloth: sequins that each face their own way, satin, leather, chiffon, gold. The scripts that made her
 * (scripts/dj-dancer) name each part's stuff; `stuff()` makes it.
 */
import * as THREE from "three";

export type Maps = Record<"face" | "back" | "mask" | "bump" | "smile" | "eye" | "lash" | "hair", THREE.Texture>;
type Shader = Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0];
type Lit = THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;

/** noise through space, for the grain of her skin and the small changes in its tone */
const GRAIN = ` varying vec3 vAt;
float h3( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( mix( h3( i ), h3( i + vec3( 1., 0., 0. ) ), f.x ), mix( h3( i + vec3( 0., 1., 0. ) ), h3( i + vec3( 1., 1., 0. ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0., 0., 1. ) ), h3( i + vec3( 1., 0., 1. ) ), f.x ), mix( h3( i + vec3( 0., 1., 1. ) ), h3( i + vec3( 1., 1., 1. ) ), f.x ), f.y ), f.z ); }`;

/** numbers every one of her skins follows: how much of the big smile's folds show */
export type SkinDials = { smile: { value: number } };

/**
 * Skin. `map`: her face or her scalp (their pictures run into the one tone of her body at her neck: `seam`), or none, her
 * body. mask: r how shiny, g how thin (ears, nose: light comes through), b how deep in a crease; `ho`: how open to the
 * sky under her hair.
 */
function skin(map: THREE.Texture | null, maps: Maps, tone: THREE.Color, dials: SkinDials): THREE.Material {
  const isFace = map !== null && map === maps.face;
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.5, metalness: 0, specularIntensity: 1, ior: 1.42, vertexColors: !map });
  if (isFace) {
    m.normalMap = maps.bump;
    m.normalScale.set(0.8, 0.8);
  }
  m.onBeforeCompile = (s: Shader) => {
    s.uniforms.uTone = { value: tone };
    if (isFace) {
      s.uniforms.uMask = { value: maps.mask };
      s.uniforms.uSmileMap = { value: maps.smile };
      s.uniforms.uSmile = dials.smile;
    }
    s.vertexShader = s.vertexShader
      .replace("void main() {", `attribute float ho; attribute float ${map ? "seam" : "low"}; varying float vHo; varying float vSeam;${map ? "" : " varying vec3 vAt;"}\nvoid main() {`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\n vHo = ho; vSeam = ${map ? "seam" : "1."};${map ? "" : " vAt = position;\n // (her clothes lie a few millimetres off her: where a dance folds the two together, the cloth stays in front)\n vec4 back = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - low * .004, 1. ); gl_Position.z = back.z / back.w * gl_Position.w;"}`);
    s.fragmentShader = s.fragmentShader
      .replace(
        "void main() {",
        `${isFace ? "uniform sampler2D uMask; uniform sampler2D uSmileMap; uniform float uSmile;" : ""} uniform vec3 uTone; vec4 skM; varying float vHo; varying float vSeam;${map ? "" : GRAIN}
#undef RE_Direct
void RE_Direct_Skin( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight o ) {
  float nl = dot( N, L.direction );
  // each colour wraps round the edge of the light by its own width: red furthest
  vec3 w = vec3( .34, .16, .10 ); vec3 d = clamp( ( nl + w ) / ( 1. + w ), 0., 1. ); d = mix( d, d * d * ( 3. - 2. * d ), .35 );
  float th = skM.g * pow( clamp( dot( V, -L.direction ) * .5 + .5, 0., 1. ), 3. ) * clamp( .35 - nl, 0., 1. );
  // a light from behind her comes through her hair first
  float bh_ = smoothstep( -.15, .45, - dot( V, L.direction ) ); float blk = mix( 1., pow( clamp( vHo * 1.05, 0., 1. ), 3. ), bh_ );
  // and it stays on her edges: what faces the room is behind the rest of her, seen from that light (it casts no shadows)
  blk *= mix( 1., 1. - .78 * smoothstep( .28, .72, dot( N, V ) ), bh_ );
  o.directDiffuse += L.color * blk * ( d * BRDF_Lambert( m.diffuseContribution ) + th * vec3( .62, .13, .07 ) );
  vec3 irr = saturate( nl ) * L.color * blk;
  PhysicalMaterial q = m; q.roughness = clamp( m.roughness * .62, .12, 1. );
  // (a broad soft sheen, and the dew on it)
  o.directSpecular += irr * ( BRDF_GGX( L.direction, V, N, m ) * .62 + BRDF_GGX( L.direction, V, N, q ) * .38 );
}
#define RE_Direct RE_Direct_Skin
void main() {`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  ${isFace ? "diffuseColor.rgb *= exp( ( texture2D( uSmileMap, vMapUv ).rgb - .502 ) * 1.4 * uSmile );\n  skM = texture2D( uMask, vMapUv );" : "skM = vec4( .28, 0., 1., 1. );"}`,
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n  ${map ? "diffuseColor.rgb = mix( diffuseColor.rgb, uTone, vSeam ); skM = mix( skM, vec4( .28, 0., 1., 1. ), vSeam );" : "float ml_ = n3( vAt * 38. ) - .5, m2_ = n3( vAt * 120. + 7. ) - .5; diffuseColor.rgb *= uTone * ( 1. + ml_ * vec3( .035, .075, .085 ) + m2_ * vec3( .02, .035, .04 ) ); skM.r += ml_ * .16;"}`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>${
          map
            ? ""
            : `
  { float px_ = length( fwidth( vAt ) ); float nr_ = 1. - smoothstep( .00035, .0011, px_ );
  if ( nr_ > 0. ) { vec3 q_ = vAt * 1250.; float e_ = .45, g0 = n3( q_ ); vec3 gd = vec3( n3( q_ + vec3( e_, 0., 0. ) ), n3( q_ + vec3( 0., e_, 0. ) ), n3( q_ + vec3( 0., 0., e_ ) ) ) - g0; vec3 dv = ( viewMatrix * vec4( gd, 0. ) ).xyz; normal = normalize( normal - ( dv - normal * dot( dv, normal ) ) * .20 * nr_ ); } }`
        }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * mix( 1.10, .56, skM.r ); float matte_ = smoothstep( .0, .15, skM.r );")
      .replace(
        "#include <aomap_fragment>",
        `
  float ao_ = skM.b * pow( clamp( vHo * 1.08, 0., 1. ), .85 );
  reflectedLight.indirectDiffuse *= pow( vec3( ao_ ), vec3( .75, 1.05, 1.15 ) );
  reflectedLight.directDiffuse *= mix( vec3( 1. ), pow( vec3( ao_ ), vec3( .6, .9, 1. ) ), .45 );
  reflectedLight.indirectSpecular *= ao_ * ao_ * mix( .08, 1.55, matte_ );
  reflectedLight.directSpecular *= ao_ * mix( .08, 1., matte_ );`,
      );
  };
  m.customProgramCacheKey = () => `her-skin ${isFace ? "face" : map ? "back" : "body"}`;
  return m;
}

/** An eye: the iris lies behind the cornea, so it shifts as she turns, and the room shines on the wet of it. */
function eye(maps: Maps): THREE.Material {
  const m = new THREE.MeshPhysicalMaterial({ map: maps.eye, roughness: 0.42, specularIntensity: 0.3, clearcoat: 1, clearcoatRoughness: 0.025, ior: 1.376 });
  m.onBeforeCompile = (s: Shader) => {
    s.vertexShader = s.vertexShader
      .replace("void main() {", "varying vec3 vE; varying vec3 vEN; varying vec3 vEV;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\n vE = position; vEN = normal; vEV = ( inverse( modelViewMatrix ) * vec4( 0., 0., 0., 1. ) ).xyz - position;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec3 vE; varying vec3 vEN; varying vec3 vEV;\nvoid main() {").replace(
      "#include <map_fragment>",
      `
  vec2 euv = vMapUv; vec3 eN = normalize( vEN ), eV = normalize( vEV ); float rr = length( euv - .5 ) * 160.; float inI = 1. - smoothstep( 24., 31., rr );
  vec3 rd = refract( -eV, eN, 1. / 1.336 ); float zI = 1.361 * .915; float tt = ( vE.z - zI ) / max( -rd.z, .25 ); vec3 hit = vE + rd * max( tt, 0. ); vec2 iu = .5 + hit.xy / 1.361 * ( 57.2958 / 160. ) * 1.03;
  euv = mix( euv, iu, inI ); vec4 sampledDiffuseColor = texture2D( map, euv ); diffuseColor *= sampledDiffuseColor;
  diffuseColor.rgb *= 1. + inI * .35 * smoothstep( .15, -.5, hit.y / .62 );`,
    )
      // the light in her eyes: a window up on one side, mirrored in the wet of each (the room's own lamps are too small to show)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
  { vec3 gv = normalize( vViewPosition ), gr = reflect( - gv, normalize( normal ) ); vec3 gl = normalize( vec3( -.46, .60, .72 ) ), gx = normalize( cross( vec3( 0., 1., 0. ), gl ) ), gy = cross( gl, gx );
  float ga = dot( gr, gx ), gb = dot( gr, gy ), on = step( 0., dot( gr, gl ) ); totalEmissiveRadiance += vec3( 1., .97, .93 ) * 2.6 * on * smoothstep( .27, .17, abs( ga ) ) * smoothstep( .33, .22, abs( gb ) );
  vec3 g2 = normalize( vec3( .50, -.42, .75 ) ); totalEmissiveRadiance += vec3( 1., .92, .88 ) * .07 * smoothstep( .80, .99, dot( gr, g2 ) ); }`,
      );
  };
  m.customProgramCacheKey = () => "her-eye";
  return m;
}

/** Her lashes: hairs so fine that a small picture of them is only a grey breath; what it loses is given back, so they frame her eyes from across a room too. */
function lash(maps: Maps): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ map: maps.lash, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  m.onBeforeCompile = (s: Shader) => {
    s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n { vec2 tz = vec2( textureSize( map, 0 ) ), dx = dFdx( vMapUv * tz ), dy = dFdy( vMapUv * tz ); float lod = max( 0., .5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) ); diffuseColor.a = clamp( diffuseColor.a * ( 1. + lod * .75 ), 0., 1. ); }");
  };
  m.customProgramCacheKey = () => "her-lash";
  return m;
}

/** The shade her lids throw on her eyes, and the wet line of her lower lid's edge. */
function eyeShade(): THREE.Material {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "#include <common>\n#include <morphtarget_pars_vertex>\n#include <skinning_pars_vertex>\nvarying vec2 u;\nvoid main(){ u = uv;\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <morphinstance_vertex>\n#include <morphtarget_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\n}",
    fragmentShader:
      "varying vec2 u; void main(){ float t = u.y; float a = pow( smoothstep( .30, 1., t ), 1.35 ) * .92 + smoothstep( .22, 0., t ) * .34; float s = min( u.x, 1. - u.x ); a = max( a, smoothstep( .24, .0, s ) * .62 ); gl_FragColor = vec4( vec3( .10, .045, .04 ), a * .85 ); }",
  });
}

/** Her hair's own shadow on itself, let through by half: light goes between hairs, and a lock on her chest isn't black under the rest. */
const SOFT_SHADOW = THREE.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/g,
  "directLight.color *= ( directLight.visible && receiveShadow ) ? mix( .52, 1., $1 ) : 1.0;",
);
/**
 * Hair: cards of some sixty hairs each. Light glances off a hair in a ring round it, twice (off its skin, white; and through
 * it and back, brown), and from behind it glows at the edges. pass 0 is what's solid, pass 1 the soft ends over it.
 */
export function hair(maps: Maps, pass: 0 | 1, tone: THREE.Vector3): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1 });
  if (pass === 0) {
    m.alphaTest = 0.4;
    m.alphaToCoverage = true;
  } else {
    m.transparent = true;
    m.depthWrite = false;
    m.depthFunc = THREE.LessDepth;
  }
  m.onBeforeCompile = (s: Shader) => {
    s.uniforms.uHair = { value: maps.hair };
    s.uniforms.uHTone = { value: tone };
    s.vertexShader = s.vertexShader
      .replace("void main() {", "attribute vec3 htan; attribute vec4 info; varying vec3 vHT; varying vec4 vInfo; varying vec2 vHU;\nvoid main() {")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n vec4 hT4 = vec4( htan, 0. );\n #ifdef USE_SKINNING\n  hT4 = vec4( ( bindMatrixInverse * skinMatrix * bindMatrix * hT4 ).xyz, 0. );\n #endif\n vHT = ( modelViewMatrix * hT4 ).xyz; vInfo = info; vHU = uv;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "void main() {",
        `uniform sampler2D uHair; uniform vec3 uHTone; varying vec3 vHT; varying vec4 vInfo; varying vec2 vHU; vec3 hT; vec3 hC; float hShift; float hAo; float hSp;
#undef RE_Direct
void RE_Direct_Hair( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight o ) {
  float tl = dot( hT, L.direction ), nl = dot( N, L.direction ); float sl = sqrt( max( 1. - tl * tl, 0. ) );
  float w = clamp( ( nl + .5 ) / 1.5, 0., 1. ); vec3 H = normalize( L.direction + V );
  float a = dot( normalize( hT + N * ( - .09 + hShift * .20 ) ), H ), b = dot( normalize( hT + N * ( .15 + hShift * .24 ) ), H );
  float s1 = pow( sqrt( max( 1. - a * a, 0. ) ), 110. ), s2 = pow( sqrt( max( 1. - b * b, 0. ) ), 24. ), s3 = pow( sqrt( max( 1. - b * b, 0. ) ), 4. ); float f = smoothstep( -.2, .5, nl );
  float k = mix( .42, 1., hAo );
  // (a light from behind her shows round her hair's edges: hair lying on her chest has all of her between it and that light,
  // and of the hair down her back, seen past her arm, we see the side that lies on her: little of the light comes through)
  float seen = dot( N, V );
  vec3 lit = L.color * mix( 1., ( 1. - .6 * smoothstep( .15, .6, seen ) ) * mix( .14, 1., smoothstep( -.45, .1, seen ) ) * ( 1. - .9 * clamp( - vInfo.w, 0., 1. ) ), smoothstep( 0., .35, - dot( V, L.direction ) ) );
  o.directDiffuse += lit * hC * ( w * mix( 1., sl, .6 ) * .55 * k );
  o.directSpecular += lit * f * hAo * hSp * ( vec3( .115, .100, .088 ) * s1 + ( hC * 2.6 + .0030 ) * s2 + hC * 1.5 * s3 );
  float bk = pow( clamp( - dot( V, L.direction ) * .5 + .5, 0., 1. ), 4. ); o.directSpecular += lit * bk * ( hC * 2.1 + .006 ) * hAo * hAo * sl;
}
#define RE_Direct RE_Direct_Hair
void main() {`,
      )
      .replace(
        "#include <map_fragment>",
        `
  vec4 hx = texture2D( uHair, vHU );
  // smaller on the screen, thinner hairs: what the small pictures lose is given back
  vec2 tz = vec2( textureSize( uHair, 0 ) ); vec2 dx = dFdx( vHU * tz ), dy = dFdy( vHU * tz ); float lod = max( 0., .5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) );
  diffuseColor.a = clamp( hx.a * ( 1. + lod * .62 ), 0., 1. ) * mix( 1., smoothstep( .0, .012, vInfo.y - hx.r * .055 - .004 ), vInfo.w );
  hT = normalize( vHT ); hShift = ( hx.b - .5 ) * .24 + ( vInfo.x - .5 ) * .05; hAo = vInfo.z; hSp = mix( .72, 1.12, hx.r ) * mix( .62, 1., hx.g );
  hC = uHTone * mix( .90, 1.12, hx.r ) * mix( .80, 1.04, hx.g ) * mix( .94, 1.06, vInfo.x ) * mix( 1., 1.22, smoothstep( .35, 1., vInfo.y ) ); diffuseColor.rgb = hC;`,
      )
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_maps>", THREE.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\(\s*geometryViewDir,\s*geometryNormal/g, "getIBLRadiance( geometryViewDir, hN_"))
      .replace("#include <lights_fragment_begin>", "vec3 hN_; { vec3 vv = normalize( vViewPosition ); vec3 p = normalize( vv - hT * dot( vv, hT ) ); hN_ = normalize( mix( p, normal, .55 ) + hT * hShift * .22 ); }\n" + SOFT_SHADOW)
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= hAo; reflectedLight.indirectSpecular *= hAo * hAo * hSp * vec3( .15, .128, .118 );");
  };
  m.customProgramCacheKey = () => `her-hair${pass}`;
  return m;
}
export const hairShadow = (maps: Maps) => new THREE.MeshDepthMaterial({ map: maps.hair, alphaTest: 0.45, side: THREE.DoubleSide });

/* ------------------------------------------------------------------ her clothes */

/** the way round and the way down a cloth's own pattern (metres), on the screen: for whatever is woven or sewn on it */
const WEAVE = `
vec3 cT, cB;
void weave( vec3 N ) {
  vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ); vec2 ux = dFdx( vCu ), uy = dFdy( vCu );
  vec3 q1 = cross( py, N ), q0 = cross( N, px ); cT = normalize( q1 * ux.x + q0 * uy.x + 1e-9 ); cB = normalize( q1 * ux.y + q0 * uy.y + 1e-9 );
}
vec3 hash3( vec2 p ) { vec3 q = vec3( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ), dot( p, vec2( 419.2, 371.9 ) ) ); return fract( sin( q ) * 43758.5453 ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( hash3( i ).x, hash3( i + vec2( 1., 0. ) ).x, f.x ), mix( hash3( i + vec2( 0., 1. ) ).x, hash3( i + vec2( 1., 1. ) ).x, f.x ), f.y ); }
`;
/** `body`: what its surface does; `more`: what that needs; `thin`: how much of it there is (before anything's thrown away) */
function woven(m: Lit, key: string, body: string, more = "", thin = ""): Lit {
  m.onBeforeCompile = (s: Shader) => {
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vCu;\nvoid main() {").replace("#include <fog_vertex>", "#include <fog_vertex>\n vCu = uv;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec2 vCu;\n${WEAVE}\n${more}\nvoid main() {`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n weave( normal );\n${body}`).replace("#include <alphamap_fragment>", `#include <alphamap_fragment>\n${thin}`);
  };
  m.customProgramCacheKey = () => `her-${key}`;
  return m;
}

/** Sequins: each a little mirror that hangs its own way. (Further off, bigger ones: never smaller than the screen can show.) */
const sequins = (color: number, size = 0.0036) =>
  woven(
    new THREE.MeshPhysicalMaterial({ color, metalness: 0.92, roughness: 0.3, envMapIntensity: 1.5, side: THREE.DoubleSide }),
    `sequin${size}`,
    `
  float pxs = max( length( dFdx( vCu ) ), length( dFdy( vCu ) ) ); float up = exp2( ceil( max( 0., log2( pxs * 1.15 / ${size.toFixed(4)} ) ) ) );
  vec2 g = vCu / ( ${size.toFixed(4)} * up ); float row = floor( g.y ); g.x += mod( row, 2. ) * .5; vec2 id = vec2( floor( g.x ), row ); vec2 f = fract( g ) - .5; vec3 h = hash3( id );
  normal = normalize( normal + ( cT * ( h.x - .5 ) + cB * ( h.y - .62 ) ) * .85 );
  float disc = smoothstep( .56, .40, length( f ) ); float far = smoothstep( 1., 4., up );
  diffuseColor.rgb *= mix( mix( .22, 1., disc ), .82, far ) * mix( .8, 1.18, h.z ); roughnessFactor = mix( .22, .40, h.z );`,
  );
/** Satin: smooth and heavy, its shine a long soft streak across the thread. */
const satin = (color: number, sheen = 0.5) => {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.04, roughness: 0.47, specularIntensity: 0.85, sheen, sheenRoughness: 0.4, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55), side: THREE.DoubleSide });
  return woven(m, "satin", `
  vec2 w = vCu * vec2( 26., 9. ); float e = .35; float n0 = n2( w ), nx = n2( w + vec2( e, 0. ) ), ny = n2( w + vec2( 0., e ) ); normal = normalize( normal - ( cT * ( nx - n0 ) + cB * ( ny - n0 ) ) * .20 );
  float th = n2( vCu * vec2( 5200., 60. ) ); roughnessFactor *= mix( .9, 1.12, th );`);
};
/** Brocade: satin with plum blossoms woven into it in gold, a branch between them. */
const brocade = (color: number, gold = 0xe2ae5c) => {
  const c = new THREE.Color(gold);
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.05, roughness: 0.45, specularIntensity: 0.9, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5), side: THREE.DoubleSide });
  return woven(
    m,
    "brocade",
    `
  float pxs = max( length( dFdx( vCu ) ), length( dFdy( vCu ) ) ); vec2 g = vCu / .062; float row = floor( g.y ); g.x += mod( row, 2. ) * .5; vec2 id = vec2( floor( g.x ), row );
  float th = blossom( fract( g ) - .5, hash3( id ) ) * ( 1. - smoothstep( .0022, .0075, pxs ) * .55 );
  float wv = n2( vCu * vec2( 2600., 900. ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} ), th * .82 );
  metalnessFactor = mix( metalnessFactor, .75, th ); roughnessFactor = mix( roughnessFactor * mix( .92, 1.1, wv ), .38, th );`,
    `
float blossom( vec2 p, vec3 h ) {
  float t = ( h.x - .5 ) * 1.6; p = mat2( cos( t ), sin( t ), - sin( t ), cos( t ) ) * p; float r = length( p ), a = atan( p.y, p.x );
  float edge = .235 * ( .70 + .30 * pow( abs( cos( 2.5 * a ) ), .75 ) ); float petal = smoothstep( .022, .0, abs( r - edge ) - .006 );
  float vein = smoothstep( .012, .0, abs( sin( 2.5 * a ) ) * r - .002 ) * step( .07, r ) * step( r, edge * .8 ); float heart = smoothstep( .012, .0, abs( r - .055 ) - .006 );
  vec2 q = p - vec2( .36, - .10 ); float bud = smoothstep( .012, .0, length( q * vec2( 1., 1.35 ) ) - .040 ); vec2 l = p - vec2( .02, .5 * p.x * p.x ); float branch = smoothstep( .012, .0, abs( l.y + .26 ) - .004 ) * step( abs( p.x ), .42 );
  return max( max( petal, vein * .8 ), max( heart, max( bud, branch * .9 ) ) );
}`,
  );
};
/** Leather: a tight grain, fine creases, a polish on top. */
const leather = (color: number, polish = 0.55) =>
  woven(
    new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.46, specularIntensity: 1, clearcoat: polish, clearcoatRoughness: 0.28, side: THREE.DoubleSide }),
    "leather",
    `
  float pxs = max( length( dFdx( vCu ) ), length( dFdy( vCu ) ) ); float near = 1. - smoothstep( .0004, .0018, pxs ); vec2 w = vCu * 900.; float e = .4;
  float n0 = n2( w ), nx = n2( w + vec2( e, 0. ) ), ny = n2( w + vec2( 0., e ) ); vec2 c = vCu * vec2( 60., 150. ); float c0 = n2( c ), cx = n2( c + vec2( e, 0. ) ), cy = n2( c + vec2( 0., e ) );
  normal = normalize( normal - ( cT * ( nx - n0 ) + cB * ( ny - n0 ) ) * .30 * near - ( cT * ( cx - c0 ) + cB * ( cy - c0 ) ) * .22 );`,
  );
/** Chiffon: you see through it where you look straight on, less at its edges and folds. */
const chiffon = (color: number, thin = 0.5) => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), transparent: true, side: THREE.DoubleSide });
  return woven(m, `chiffon${thin}`, `diffuseColor.a = mix( ${thin.toFixed(2)}, .97, pow( 1. - abs( dot( normal, normalize( vViewPosition ) ) ), 1.4 ) );`);
};
/** a colour as the shaders write one */
const glsl = (color: number) => {
  const c = new THREE.Color(color);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};
/** Embroidery: five-petalled blossoms with two leaves each, one to a square of `cell` metres, wherever `much` (0 to 1) has one. x: thread or not, y: the stitches' sheen, z: petal 0, leaf 1. */
const STITCH = `
vec3 stitch( vec2 at, float cell, float much ) {
  vec2 g = at / cell; float row = floor( g.y ); g.x += mod( row, 2. ) * .5; vec2 id = vec2( floor( g.x ), row ); vec3 h = hash3( id + 3.7 ); vec2 p = fract( g ) - .5 - ( h.xy - .5 ) * .22;
  if ( h.z > much ) return vec3( 0. );
  float t = h.x * 6.283; p = mat2( cos( t ), sin( t ), - sin( t ), cos( t ) ) * p / mix( .72, 1.05, h.y ); float r = length( p ), a = atan( p.y, p.x );
  float edge = .235 * ( .58 + .42 * pow( abs( cos( 2.5 * a ) ), .55 ) ); float w = fwidth( r ) + .004; float petal = smoothstep( w, - w, r - edge ), heart = smoothstep( w, - w, r - .045 );
  float gap = smoothstep( .0, .022, abs( cos( 2.5 * a ) ) * r - .004 ); petal *= mix( 1., gap, step( .05, r ) ); float leaf = 0.;
  for ( float k = 0.; k < 2.; k ++ ) { float q = 1.1 + k * 2.3 + h.y; vec2 l = mat2( cos( q ), sin( q ), - sin( q ), cos( q ) ) * p - vec2( .335, 0. ); float e = length( l * vec2( 1., 2.6 ) ) - .105; leaf = max( leaf, smoothstep( w, - w, e ) * smoothstep( .0, .012, abs( l.y ) + .004 ) ); }
  float sew = .5 + .5 * sin( mix( a * 34., ( p.x + p.y ) * 190., step( petal, leaf ) ) ); return vec3( max( petal, leaf ), mix( .62, 1., sew ) + heart * .5, step( petal, leaf ) );
}`;
/** Silk: soft, heavy enough to hang, one colour running into the other down it (`len` metres), and thinning out into nothing at its hem (what's over it goes on down). With `bloom`: a bodice, sewn towards its top with blossoms in the colour it runs into. */
const silk = (color: number, to = color, len = 0.6, bloom = false) => {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.52, specularIntensity: 0.7, sheen: 0.35, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
  // (its hem goes in grains, drawn solid: seen through, the net's far side would be drawn over it)
  m.alphaHash = !bloom;
  return woven(
    m,
    `silk${color}-${to}-${len}${bloom}`,
    `
  diffuseColor.rgb *= mix( ${glsl(color)}, ${glsl(to)}, ${bloom ? "smoothstep( -.17, -.02, vCu.y )" : `smoothstep( .1, 1., vCu.y / ${len.toFixed(2)} )`} );
  { vec2 w = vCu * vec2( 34., 7. ); float e = .35, a0 = n2( w ), ax = n2( w + vec2( e, 0. ) ), ay = n2( w + vec2( 0., e ) ); normal = normalize( normal - ( cT * ( ax - a0 ) + cB * ( ay - a0 ) ) * .24 ); }
  ${bloom ? `float up_ = smoothstep( -.08, -.22, vCu.y ); vec3 st = stitch( vCu, .034, .08 + .72 * up_ ), s2_ = stitch( vCu + 3.13, .019, .10 + .62 * up_ ); st = mix( s2_, st, st.x ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( ${glsl(to)}, vec3( .46, .60, .90 ), .30 ) * st.y, st.x * .88 ); metalnessFactor = mix( metalnessFactor, .25, st.x ); roughnessFactor = mix( roughnessFactor, .28, st.x );` : ""}`,
    bloom ? STITCH : "",
    bloom ? "" : `diffuseColor.a = 1. - smoothstep( ${(len * 0.66).toFixed(3)}, ${(len * 0.98).toFixed(3)}, vCu.y );`,
  );
};
/** Tulle: fine net in soft gathers, thinner than chiffon, one colour running into the other down it; blossoms towards the hem and here and there a point that catches the light. */
const tulle = (color: number, to = color, len = 0.95) => {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), transparent: true, side: THREE.DoubleSide });
  return woven(
    m,
    `tulle${color}-${to}-${len}`,
    `
  float dn = vCu.y / ${len.toFixed(2)}; diffuseColor.rgb *= mix( ${glsl(color)}, ${glsl(to)}, smoothstep( .12, 1., dn ) );
  { vec2 w = vCu * vec2( 95., 2.6 ); float e = .4, a0 = n2( w ), ax = n2( w + vec2( e, 0. ) ); normal = normalize( normal - cT * ( ax - a0 ) * .55 ); }
  float thru = abs( dot( normal, normalize( vViewPosition ) ) ); diffuseColor.a = mix( .30, .94, pow( 1. - thru, 1.25 ) );
  vec3 st = stitch( vCu, .052, .05 + .70 * smoothstep( .52, .98, dn ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .86, .90, .98 ) * st.y, st.x ); diffuseColor.a = max( diffuseColor.a, st.x * .92 ); metalnessFactor = mix( metalnessFactor, .2, st.x ); roughnessFactor = mix( roughnessFactor, .32, st.x );
  { float px = max( length( dFdx( vCu ) ), length( dFdy( vCu ) ) ); float cell = .016 * exp2( ceil( max( 0., log2( px * 6. / .016 ) ) ) ); vec2 g = vCu / cell; vec3 h = hash3( floor( g ) + 11. ); vec2 q = fract( g ) - .5 - ( h.xy - .5 ) * .6;
    float dot_ = smoothstep( 1., .4, length( q ) * cell / max( .0011, px * .75 ) ); float turn = sin( dot( normal, h * 2. - 1. ) * 26. + h.z * 6.283 ); float spark = dot_ * smoothstep( .86, 1., turn ) * step( .42, h.x ); totalEmissiveRadiance += vec3( 1., .98, .95 ) * spark * 2.2; diffuseColor.a = max( diffuseColor.a, spark ); }`,
    STITCH,
  );
};
/** The veil over her shoulders: net you hardly see, silver blossoms sewn on it, many where the bodice begins, few at its neckline. */
const veil = (color: number) => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide });
  return woven(
    m,
    `veil${color}`,
    `
  float up = smoothstep( 1.30, 1.40, vCu.y ); vec3 st = stitch( vCu, .030, mix( .96, .22, up ) ); vec2 nt = abs( fract( vCu * mat2( .707, -.707, .707, .707 ) / .0012 ) - .5 ); float net = smoothstep( .40, .5, max( nt.x, nt.y ) );
  float px = length( fwidth( vCu ) ); float mesh = mix( net * .22, .05, smoothstep( .00025, .0007, px ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .86, .90, .98 ) * st.y, st.x ); diffuseColor.a = max( mesh, st.x * .95 );
  metalnessFactor = mix( 0., .18, st.x ); roughnessFactor = mix( .6, .30, st.x );`,
    STITCH,
  );
};
/** A band of little pearls and cut stones, row by row: each round, each with its own point of light. */
const beads = (color: number, size = 0.0042) =>
  woven(
    new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.22, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.8, side: THREE.DoubleSide }),
    `beads${size}`,
    `
  float px = max( length( dFdx( vCu ) ), length( dFdy( vCu ) ) ); float cell = ${size.toFixed(4)} * exp2( ceil( max( 0., log2( px * 2.2 / ${size.toFixed(4)} ) ) ) );
  vec2 g = vCu / cell; float row = floor( g.x ); g.y += mod( row, 2. ) * .5; vec2 id = vec2( row, floor( g.y ) ); vec2 f = fract( g ) - .5; float r = length( f ); vec3 h = hash3( id );
  float dome = smoothstep( .5, .42, r ); normal = normalize( normal + ( cT * f.x + cB * f.y ) * 2.3 * dome ); diffuseColor.rgb *= mix( .30, 1., dome ) * mix( .86, 1.06, h.x );
  float cut_ = step( .72, h.z ); float turn = sin( dot( normal, h * 2. - 1. ) * 22. + h.y * 6.283 ); totalEmissiveRadiance += vec3( .95, .98, 1. ) * dome * ( .10 + cut_ * smoothstep( .75, 1., turn ) * 2.4 );`,
  );
const metal = (color: number, roughness = 0.24) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, envMapIntensity: 1.6 });
const plain = (color: number, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });

/** the clothes' stuffs, by the names the scripts give them (after a colon, a colour of the outfit's own; what it runs into; over how many centimetres) */
const CLOTHES: Record<string, (color?: number, to?: number, len?: number) => THREE.Material> = {
  sequin: (c = 0xf0a890) => sequins(c),
  satin: (c = 0x7a0f22) => satin(c),
  brocade: (c = 0xa80f1e) => brocade(c),
  leather: (c = 0x0b0b0d) => leather(c),
  patent: (c = 0x0a0a0c) => leather(c, 1),
  chiffon: (c = 0xfff6f2) => chiffon(c),
  silk: (c = 0xf4f8ff, to = c, len = 0.6) => silk(c, to, len),
  silkbloom: (c = 0xf4f8ff, to = c) => silk(c, to, 0.6, true),
  tulle: (c = 0xf6f9ff, to = c, len = 0.95) => tulle(c, to, len),
  veil: (c = 0xe9f0ff) => veil(c),
  beads: (c = 0xf2f5fb) => beads(c),
  pearl: (c = 0xf4f1ee) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: new THREE.Color(0xffd9e6), emissive: new THREE.Color(c), emissiveIntensity: 0.06, envMapIntensity: 1.6 }),
  gem: (c = 0x8fc0ff) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, metalness: 0.15, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, emissive: new THREE.Color(c), emissiveIntensity: 0.28, envMapIntensity: 2.6 }),
  // (worn close to a face under a lamp: bright, not a mirror of a dark room)
  white: (c = 0xe6eaf2) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, metalness: 0.45, specularIntensity: 1, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.7, side: THREE.DoubleSide }),
  gold: (c = 0xe9b574) => metal(c),
  silver: (c = 0xd8dce2) => metal(c),
  // (her nails: a rose polish. Not mirrors: the coloured lights behind her made one purple and the next red. Both sides: their ends show past her fingertips from the palm)
  nail: (c = 0xc4545f) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, metalness: 0, specularIntensity: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.9, side: THREE.DoubleSide }),
  under: (c = 0x5a3a34) => plain(c),
  cotton: (c = 0xf4efe9) => plain(c, 0.85),
};

/** The stuff a part is made of. */
export function stuff(name: string, maps: Maps, tone: THREE.Color, dials: SkinDials): THREE.Material {
  const [kind, more = ""] = name.split(":");
  const [hex, hex2, cm] = more.split("-");
  const color = hex ? parseInt(hex, 16) : undefined;
  switch (kind) {
    case "face":
      return skin(maps.face, maps, tone, dials);
    case "back":
      return skin(maps.back, maps, tone, dials);
    case "skin":
      return skin(null, maps, tone, dials);
    case "eye":
      return eye(maps);
    case "occ":
      return eyeShade();
    case "tear":
      return new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0, roughness: 0.04, specularIntensity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    case "lash":
      return lash(maps);
    case "teeth":
      return new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, specularIntensity: 0.8, side: THREE.DoubleSide });
    default:
      return (CLOTHES[kind] ?? CLOTHES.cotton)(color, hex2 ? parseInt(hex2, 16) : undefined, cm ? Number(cm) / 100 : undefined);
  }
}
