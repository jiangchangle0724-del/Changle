import * as T from "three";
// Skin: light that goes in and comes out redder (wrapped, wider in red than in blue), two shines (oil over skin), light through
// thin places, no grey shadows. mask: r how shiny, g how thin (ears, nose), b how much shade creases keep (occlusion).
export function skinMaterial({ map, mask, normalMap, smile }) {
  const m = new T.MeshPhysicalMaterial({ map, roughness: .5, metalness: 0, specularIntensity: .62, ior: 1.4 }); if (normalMap) { m.normalMap = normalMap; m.normalScale.set(.8, .8); }
  m.userData.smile = { value: 0 }; m.userData.hairOn = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uMask = { value: mask }; s.uniforms.uSmileMap = { value: smile || null }; s.uniforms.uSmile = m.userData.smile; s.uniforms.uHairOn = m.userData.hairOn;
    s.vertexShader = s.vertexShader.replace("void main() {", "attribute float ho; varying float vHo;\nvoid main() {").replace("#include <fog_vertex>", "#include <fog_vertex>\n vHo = ho;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform sampler2D uMask; uniform sampler2D uSmileMap; uniform float uSmile; vec4 skM; varying float vHo; uniform float uHairOn;
#undef RE_Direct
void RE_Direct_Skin( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight o ) {
  float nl = dot( N, L.direction );
  // each colour wraps round the edge of the light by its own width: red furthest
  vec3 w = vec3( .34, .16, .10 ); vec3 d = clamp( ( nl + w ) / ( ( 1. + w ) ), 0., 1. ); d = mix( d, d * d * ( 3. - 2. * d ), .35 );
  float th = skM.g * pow( clamp( dot( V, -L.direction ) * .5 + .5, 0., 1. ), 3. ) * clamp( .35 - nl, 0., 1. );
  o.directDiffuse += L.color * ( d * BRDF_Lambert( m.diffuseContribution ) + th * vec3( .62, .13, .07 ) );
  vec3 irr = saturate( nl ) * L.color;
  // a light from behind her comes through her hair first
  float blk = mix( 1., pow( clamp( vHo * 1.05, 0., 1. ), 3. ), uHairOn * smoothstep( -.15, .45, - dot( V, L.direction ) ) ); irr *= blk; o.directDiffuse -= L.color * ( d * BRDF_Lambert( m.diffuseContribution ) + th * vec3( .62, .13, .07 ) ) * ( 1. - blk );
  PhysicalMaterial q = m; q.roughness = clamp( m.roughness * .62, .12, 1. );
  o.directSpecular += irr * ( BRDF_GGX( L.direction, V, N, m ) * .72 + BRDF_GGX( L.direction, V, N, q ) * .28 );
}
#define RE_Direct RE_Direct_Skin
void main() {`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n  ${smile ? "diffuseColor.rgb *= exp( ( texture2D( uSmileMap, vMapUv ).rgb - .502 ) * 1.4 * uSmile );" : ""}\n  skM = ${mask ? "texture2D( uMask, vMapUv )" : "vec4( .5, 0., 1., 1. )"};`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * mix( 1.18, .62, skM.r ); float matte_ = smoothstep( .0, .15, skM.r );")
      .replace("#include <aomap_fragment>", `
  float ao_ = skM.b * mix( 1., pow( clamp( vHo * 1.08, 0., 1. ), .85 ), uHairOn ); reflectedLight.indirectDiffuse *= pow( vec3( ao_ ), vec3( .75, 1.05, 1.15 ) ); reflectedLight.directDiffuse *= mix( vec3( 1. ), pow( vec3( ao_ ), vec3( .6, .9, 1. ) ), .45 ); reflectedLight.indirectSpecular *= ao_ * ao_ * mix( .08, 1., matte_ ); reflectedLight.directSpecular *= ao_ * mix( .08, 1., matte_ );`);
  };
  m.customProgramCacheKey = () => "skin" + !!mask + !!normalMap + !!smile; return m;
}
export function eyeMaterial({ map }) {
  const m = new T.MeshPhysicalMaterial({ map, roughness: .42, specularIntensity: .3, clearcoat: 1, clearcoatRoughness: .025, ior: 1.376 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vE; varying vec3 vEN; varying vec3 vEV;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\n vE = position; vEN = normal; vEV = ( inverse( modelViewMatrix ) * vec4( 0., 0., 0., 1. ) ).xyz - position;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec3 vE; varying vec3 vEN; varying vec3 vEV;\nvoid main() {").replace("#include <map_fragment>", `
  // the iris lies behind the cornea: the ray bends going in, and lands on a flat disc 2.6 mm behind it
  vec2 euv = vMapUv; vec3 eN = normalize( vEN ), eV = normalize( vEV ); float rr = length( euv - .5 ) * 160.; float inI = 1. - smoothstep( 24., 31., rr );
  vec3 rd = refract( -eV, eN, 1. / 1.336 ); float R_ = length( vE ); float zI = 1.361 * .915; float tt = ( vE.z - zI ) / max( -rd.z, .25 ); vec3 hit = vE + rd * max( tt, 0. ); vec2 iu = .5 + hit.xy / ( 1.361 * 1. ) * ( 57.2958 / 160. ) * 1.03;
  euv = mix( euv, iu, inI ); vec4 sampledDiffuseColor = texture2D( map, euv ); diffuseColor *= sampledDiffuseColor;
  // light gathered at the iris's far side from the lamp (a caustic), a little
  diffuseColor.rgb *= 1. + inI * .35 * smoothstep( .15, -.5, ( hit.y ) / .62 );`);
  };
  m.customProgramCacheKey = () => "eye"; return m;
}
export function lashMaterial({ map }) { return new T.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }); }
// Hair: each card carries some sixty hairs. Light glances off a hair in a ring round it, twice (off its skin, white; and
// through it and back, brown), and from behind it glows at the edges. pass 0 is what's solid, pass 1 the soft ends over it.
export function hairMaterial({ map, pass, tone = [.0112, .0072, .0060] }) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, side: T.DoubleSide, envMapIntensity: 1 });
  if (pass === 0) { m.alphaTest = .40; m.alphaToCoverage = true; } else { m.transparent = true; m.depthWrite = false; m.depthFunc = T.LessDepth; }
  m.onBeforeCompile = (s) => {
    s.uniforms.uHair = { value: map }; s.uniforms.uTone = { value: new T.Vector3(...tone) };
    s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec3 htan; attribute vec4 info; varying vec3 vHT; varying vec4 vInfo; varying vec2 vHU;\nvoid main() {").replace("#include <fog_vertex>", "#include <fog_vertex>\n vHT = ( modelViewMatrix * vec4( htan, 0. ) ).xyz; vInfo = info; vHU = uv;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform sampler2D uHair; uniform vec3 uTone; varying vec3 vHT; varying vec4 vInfo; varying vec2 vHU; vec3 hT; vec3 hC; float hShift; float hAo; float hSp;
#undef RE_Direct
void RE_Direct_Hair( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight o ) {
  float tl = dot( hT, L.direction ), nl = dot( N, L.direction ); float sl = sqrt( max( 1. - tl * tl, 0. ) );
  float w = clamp( ( nl + .5 ) / 1.5, 0., 1. ); vec3 H = normalize( L.direction + V );
  float a = dot( normalize( hT + N * ( - .09 + hShift * .20 ) ), H ), b = dot( normalize( hT + N * ( .15 + hShift * .24 ) ), H );
  float s1 = pow( sqrt( max( 1. - a * a, 0. ) ), 110. ), s2 = pow( sqrt( max( 1. - b * b, 0. ) ), 24. ); float f = smoothstep( -.2, .5, nl );
  float k = mix( .30, 1., hAo );
  o.directDiffuse += L.color * hC * ( w * mix( 1., sl, .6 ) * .55 * k );
  o.directSpecular += L.color * f * hAo * hSp * ( vec3( .082, .074, .068 ) * s1 + ( hC * 2.6 + .0028 ) * s2 );
  // from behind: through the outer hairs
  float bk = pow( clamp( - dot( V, L.direction ) * .5 + .5, 0., 1. ), 4. ); o.directSpecular += L.color * bk * ( hC * 3.2 + .010 ) * hAo * hAo * sl;
}
#define RE_Direct RE_Direct_Hair
void main() {`)
      .replace("#include <map_fragment>", `
  vec4 hx = texture2D( uHair, vHU ); 
  // smaller on the screen, thinner hairs: what the small pictures lose is given back
  vec2 dx = dFdx( vHU * vec2( 2048., 1024. ) ), dy = dFdy( vHU * vec2( 2048., 1024. ) ); float lod = max( 0., .5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) ); diffuseColor.a = clamp( hx.a * ( 1. + lod * .30 ), 0., 1. ) * mix( 1., smoothstep( .0, .012, vInfo.y - hx.r * .055 - .004 ), vInfo.w );
  hT = normalize( vHT ); hShift = ( hx.b - .5 ) * .62 + ( vInfo.x - .5 ) * .05; hAo = vInfo.z; hSp = mix( .5, 1.2, hx.r ) * mix( .35, 1., hx.g );
  hC = uTone * mix( .72, 1.34, hx.r ) * mix( .55, 1.08, hx.g ) * mix( .94, 1.06, vInfo.x ) * mix( 1., 1.5, smoothstep( .35, 1., vInfo.y ) ); diffuseColor.rgb = hC;`)
      .replace("#include <normal_fragment_begin>", "float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_maps>", T.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\(\s*geometryViewDir,\s*geometryNormal/g, "getIBLRadiance( geometryViewDir, hN_"))
      .replace("#include <lights_fragment_begin>", "vec3 hN_; { vec3 vv = normalize( vViewPosition ); vec3 p = normalize( vv - hT * dot( vv, hT ) ); hN_ = normalize( mix( p, normal, .55 ) + hT * hShift * .22 ); }\n#include <lights_fragment_begin>")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= hAo; reflectedLight.indirectSpecular *= hAo * hAo * hSp * vec3( .15, .128, .118 );");
  };
  m.customProgramCacheKey = () => "hair" + pass; return m;
}
hairMaterial.depth = ({ map }) => new T.MeshDepthMaterial({ map, alphaTest: .45, side: T.DoubleSide });
