/* One light model for everything. three's own chunks are extended before any material compiles, so characters, vehicles
   and scenery all know if they stand in the room, in the open or under the ground, without a single extra light object.
     OW_STATIC  scenery: no lamp glow (those are drawn on the ground)
     OW_LAMPS   scenery that takes the lamps' glow after all
     OW_BAKED   has two baked maps in owLampMap (colour, sqrt coded) and owSkyMap (grey, sqrt coded), read at vLm */
import * as THREE from 'three';
export const ROOM = { x0: -9, x1: 7, z0: 46, z1: 57, h: 3.3 };
const N = 25;
export const U = new Float32Array(N * 4);
const NAMES = ['sky', 'roomKey', 'roomTop', 'roomLow', 'sunCol', 'sunDir', 'headPos', 'headDir', 'mode', 'lampCol', 'l0', 'l1', 'l2', 'l3', 'accA', 'accAc', 'accB', 'accBc', 'accC', 'accCc', 'misc',
  'cfg',              /* x: shadow quality 0 cheap, 1 middle, 2 best. y: blur per metre between blocker and ground. z, w: smallest and widest blur in metres */
  'shR', 'shU', 'shL']; /* the shadow map's axes in the world. shR.w: one pixel of the map (0..1). shU.w: width of the map in metres. shL.w: 1 / its depth in metres */
export const I = Object.fromEntries(NAMES.map((n, i) => [n, i * 4]));
export const put = (name, x, y, z, w) => { const i = I[name]; U[i] = x; U[i + 1] = y; U[i + 2] = z; if (w !== undefined) U[i + 3] = w; };
/* holds the reflections of the room; the texture is shared by every material, so its clone is itself */
export const share = t => { t.isRenderTargetTexture = false; t.clone = () => t; return t; };
export function install(roomTex, shadowTex) {
  const C = THREE.ShaderChunk, G = n => `ow[${NAMES.indexOf(n)}]`;
  for (const k of ['standard', 'physical']) { const u = THREE.ShaderLib[k].uniforms; u.ow = { value: U }; u.owRoom = { value: roomTex }; u.owSh = { value: shadowTex }; }
  C.envmap_physical_pars_fragment = `
#ifdef STANDARD
uniform vec4 ow[${N}]; uniform sampler2D owRoom;
float owIn=0.,owUnder=0.,owShade=1.,owOcc=1.; vec3 owP=vec3(0.),owN=vec3(0.,1.,0.);
#endif
` + C.envmap_physical_pars_fragment
    .replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );', 'vec4 envMapColor = owIn>.5?vec4(0.):textureCubeUV(envMap,envMapRotation*worldNormal,1.)*(1.-owUnder);')
    .replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', `
			vec4 envMapColor;
			if(owIn>.5){
				vec3 owA=(vec3(${ROOM.x1}.,${ROOM.h},${ROOM.z1}.)-owP)/reflectVec,owB=(vec3(${ROOM.x0}.,0.,${ROOM.z0}.)-owP)/reflectVec,owM=max(owA,owB);
				vec3 owD=owP+reflectVec*max(0.,min(owM.x,min(owM.y,owM.z)))-vec3(-1.,1.45,51.5);
				envMapColor=textureCubeUV(owRoom,normalize(mix(owD,reflectVec,step(.6,roughness)*.5)),roughness);
			}else{ envMapColor=textureCubeUV(envMap,envMapRotation*reflectVec,roughness); envMapColor.rgb=mix(envMapColor.rgb,vec3(.10,.12,.15),owUnder); }
			envMapColor.rgb*=owOcc;`);
  C.lights_fragment_begin = C.lights_fragment_begin
    .replace('IncidentLight directLight;', `IncidentLight directLight;
#ifdef STANDARD
	{ mat3 owVM=mat3(viewMatrix); owP=cameraPosition-vViewPosition*owVM; owN=normalize(geometryNormal*owVM); }
	owIn=step(${ROOM.x0 - .12},owP.x)*step(owP.x,${ROOM.x1 + .12})*step(${ROOM.z0 - .02},owP.z)*step(owP.z,${ROOM.z1 + .1})*step(owP.y,${ROOM.h + .02})*step(-.5,owP.y);
	owUnder=1.-smoothstep(-1.9,-.25,owP.y);
	owUnder=max(owUnder,step(owP.y,-.55)*step(61.6,owP.x)*step(owP.x,116.4)*step(-18.1,owP.z)*step(owP.z,30.4));
	float owKeyed=${G('mode')}.x; /* 1: the shadow light is the room's ceiling light */
#endif`)
    .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', `
		#ifdef STANDARD
		owShade=receiveShadow?owShadow(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz):1.;
		#else
		directLight.color *= ( receiveShadow ) ? getShadow( directionalShadowMap[ i ]`)
    .replace(/(vDirectionalShadowCoord\[ i \] \) : 1\.0;)\s*#endif/, `$1
		#endif
		#endif
		#ifdef STANDARD
		#ifdef OW_BAKED
		directLight.color*=owShade*mix(mix(1.,${G('mode')}.y,owIn),0.,owKeyed);
		#else
		directLight.color*=owShade*mix(mix(1.,${G('mode')}.y,owIn)*(1.-owUnder),owIn,owKeyed);
		#endif
		#endif`)
    .replace('#if ( NUM_RECT_AREA_LIGHTS > 0 )', `#ifdef STANDARD
	/* while the shadow light serves the room, the sun outside goes on without shadows */
	if(owKeyed>.5&&owIn<.5&&owUnder<.5){ directLight.direction=normalize((viewMatrix*vec4(${G('sunDir')}.xyz,0.)).xyz); directLight.color=${G('sunCol')}.rgb; directLight.visible=true; RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
	#ifndef OW_BAKED
	if(owIn>.5){ /* soft light from the camera's side and above: people always read well */
		directLight.direction=normalize(geometryViewDir*.75+(viewMatrix*vec4(.35,1.,-.2,0.)).xyz); directLight.color=${G('roomKey')}.rgb*mix(1.,mix(.55,1.,owShade),owKeyed); directLight.visible=true;
		RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
	}
	#endif
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 )`);
  /* Soft shadows. A few looks at the plain map find how far away the thing is that throws the shadow; the edge then gets as wide as that distance asks for:
     sharp at the feet, soft from a roof. The blur itself reads the depth map with the hardware's own 2x2 filter. The slope of the ground is taken into account,
     so wide blurs do not shade the surface itself. Lit places stop after the first looks. */
  C.shadowmap_pars_fragment += `
#if defined( STANDARD ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow owSh;
float owShadow(sampler2D plain,vec3 p){
	if(p.x<=0.||p.x>=1.||p.y<=0.||p.y>=1.||p.z>=1.)return 1.;
	vec3 n=vec3(dot(owN,${G('shR')}.xyz),dot(owN,${G('shU')}.xyz),dot(owN,${G('shL')}.xyz)); float wide=${G('shU')}.w,px=${G('shR')}.w,range=${G('shL')}.w;
	vec2 slope=clamp(n.xy/max(n.z,.12),-4.,4.)*wide*range; vec4 cf=${G('cfg')};
	float edge=min(1.,min(min(p.x,1.-p.x),min(p.y,1.-p.y))*14.); /* fades out towards the end of the map */
	p.z-=.018*range; float s=0.;
	if(cf.x<.5){ vec2 o=vec2(px*.75); float b=dot(abs(slope),o)*.6; s=(texture(owSh,vec3(p.xy+o,p.z-b))+texture(owSh,vec3(p.xy-o,p.z-b))+texture(owSh,vec3(p.xy+vec2(o.x,-o.y),p.z-b))+texture(owSh,vec3(p.xy+vec2(-o.x,o.y),p.z-b)))*.25; return mix(1.,s,edge); }
	float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); float reach=max(cf.w*.7/wide,px*2.);
	float hit=0.,sum=0.; vec2 d=vec2(1.,0.); const mat2 g=mat2(-.73736888,.67549029,-.67549029,-.73736888);
	int looks=cf.x>1.5?7:5; float fl=float(looks);
	for(int i=0;i<7;i++){ if(i>=looks)break; vec2 o=m*d*(sqrt((float(i)+.3)/fl)*reach); float z=unpackRGBAToDepth(texture2D(plain,p.xy+o)),e=p.z+dot(slope,o)-(px*wide*.7+.01)*range; if(z<e){hit+=1.;sum+=e-z;} d=g*d; }
	if(hit<.5)return 1.;
	float r=clamp(sum/hit/range*cf.y,max(cf.z,px*wide*1.1),cf.w)/wide;
	int n2=cf.x>1.5?12:6; float f2=float(n2); d=vec2(1.,0.);
	for(int i=0;i<12;i++){ if(i>=n2)break; vec2 o=m*d*(sqrt((float(i)+.5)/f2)*r); s+=texture(owSh,vec3(p.xy+o,p.z+dot(slope,o)-px*wide*.35*range)); d=g*d; }
	return mix(1.,s/f2,edge);
}
#endif
`;
  C.lights_fragment_maps = `
#if defined( STANDARD ) && defined( RE_IndirectDiffuse )
	#ifdef OW_BAKED
	{ vec3 a=texture2D(owLampMap,vLm).rgb; float b=texture2D(owSkyMap,vLm).r; a*=a*8.; b*=b*OW_SKYR; vec3 li=a*${G('sky')}.w*${G('lampCol')}.rgb*mix(1.,mix(.42,1.,owShade),owKeyed*owIn); vec3 sk=b*${G('sky')}.rgb*mix(1.,${G('mode')}.z,owIn);
	irradiance+=(li+sk)*PI; owOcc=mix(clamp(b*1.6+.12,0.,1.),clamp(dot(li+sk,vec3(.5)),.15,1.),owIn); }
	#else
	if(owIn>.5){ /* in the room: ceiling, floor bounce and three coloured glows */
		irradiance+=PI*mix(${G('roomLow')}.rgb,${G('roomTop')}.rgb,owN.y*.5+.5);
		${['A', 'B', 'C'].map(k => `{ vec3 l=${G('acc' + k)}.xyz-owP; float d=dot(l,l); irradiance+=${G('acc' + k + 'c')}.rgb*(PI*max(0.,dot(owN,l)/sqrt(d)*.7+.3)/(1.+d*.35)); }`).join('\n')}
	}else{
		/* light from the room falls out through its glass front */
		vec3 l=vec3(clamp(owP.x,${ROOM.x0 + .5},${ROOM.x1 - .5}),clamp(owP.y,.6,2.7),${ROOM.z0}.)-owP; float d2=dot(l,l),d=sqrt(d2)+.01;
		irradiance+=${G('lampCol')}.rgb*(${G('sky')}.w*step(owP.z,${ROOM.z0}.05)*PI*.62*max(0.,dot(owN,l)/d*.7+.3)*(.25+.75*l.z/d)/(1.+.16*d2));
		#if !defined( OW_STATIC ) || defined( OW_LAMPS )
		vec4 q; ${[0, 1, 2, 3].map(i => `q=${G('l' + i)}; if(q.w>0.){ l=q.xyz-owP; d2=dot(l,l); irradiance+=${G('accAc')}.w*q.w*vec3(1.,.82,.58)*max(0.,dot(owN,l)/sqrt(d2)*.75+.25)/(1.+d2*.09); }`).join(' ')}
		#endif
	}
	if(${G('headPos')}.w>0.){ vec3 l=${G('headPos')}.xyz-owP; float d=length(l); l/=d; float c=dot(-l,${G('headDir')}.xyz); irradiance+=vec3(1.,.88,.66)*(${G('headPos')}.w*(smoothstep(.84,.985,c)*.8+.2*smoothstep(.6,.9,c))*max(.3,dot(owN,l))*smoothstep(75.,25.,d)/(1.+.006*d*d)); }
	#ifndef OW_STATIC
	if(owIn<.5) irradiance+=${G('misc')}.rgb*(max(0.,dot(geometryNormal,geometryViewDir)*.65+.35)*(1.-owUnder)); /* a little light from the viewer's side, so nobody is only a shape */
	#endif
	if(owUnder>0.){ vec3 l=vec3(clamp(66.9+10.*floor((owP.x-61.9)/10.),66.,107.8),-.66,clamp(-11.9+12.*floor((owP.z+17.9)/12.),-12.,25.))-owP; float d2=dot(l,l);
		irradiance+=owUnder*PI*(vec3(.26,.28,.34)+vec3(.20,.18,.16)*max(0.,-owN.y)+vec3(1.1,1.2,1.3)*max(0.,dot(owN,l)/sqrt(d2)*.8+.2)*3.2/(1.+d2*.28)); directLight.direction=normalize((viewMatrix*vec4(l,0.)).xyz); directLight.color=vec3(owUnder*7./(1.+d2*.2)); RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }
	#endif
#endif
` + C.lights_fragment_maps;
}
