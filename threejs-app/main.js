import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { crearPersonaje } from './personaje.js';

// ---------- escena, cámara y renderizador ----------
const renderer = new THREE.WebGLRenderer( { antialias: true } );
renderer.setPixelRatio( Math.min( window.devicePixelRatio, 2 ) );
renderer.setSize( window.innerWidth, window.innerHeight );
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild( renderer.domElement );

const scene = new THREE.Scene();

// cielo de atardecer
const cielo = document.createElement( 'canvas' );
cielo.width = 4;
cielo.height = 512;
const ctx = cielo.getContext( '2d' );
const degradado = ctx.createLinearGradient( 0, 0, 0, 512 );
degradado.addColorStop( 0, '#111a3a' );
degradado.addColorStop( 0.55, '#4b3f72' );
degradado.addColorStop( 0.8, '#c96f6b' );
degradado.addColorStop( 1, '#f0a868' );
ctx.fillStyle = degradado;
ctx.fillRect( 0, 0, 4, 512 );
scene.background = new THREE.CanvasTexture( cielo );
scene.background.colorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 0.1, 300 );

// ---------- controles: rodea sola; arrastrar gira, rueda acerca ----------
const controls = new OrbitControls( camera, renderer.domElement );
controls.target.set( 0, 0.4, 0 );
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 7;
controls.maxDistance = 45;
controls.maxPolarAngle = Math.PI * 0.62;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.9;

// en pantallas angostas la cámara arranca más lejos
const distancia = 20 * Math.max( 1, 1.1 / camera.aspect );
camera.position.set( 0.68, 0.38, 0.68 ).normalize().multiplyScalar( distancia ).add( controls.target );

let reanudar;
controls.addEventListener( 'start', () => {
	clearTimeout( reanudar );
	controls.autoRotate = false;
} );
controls.addEventListener( 'end', () => {
	reanudar = setTimeout( () => controls.autoRotate = true, 3000 );
} );

// ---------- luces ----------
scene.add( new THREE.HemisphereLight( 0x9fb4ff, 0x6b4636, 1.7 ) );

// relleno desde atrás, para que ningún lado quede a oscuras
const relleno = new THREE.DirectionalLight( 0xc9a6ff, 1.2 );
relleno.position.set( - 8, 4, - 7 );
scene.add( relleno );

const sol = new THREE.DirectionalLight( 0xffb26b, 2.2 );
sol.position.set( 9, 9, 5 );
sol.castShadow = true;
sol.shadow.mapSize.set( 2048, 2048 );
Object.assign( sol.shadow.camera, { left: - 9, right: 9, top: 9, bottom: - 9 } );
sol.shadow.bias = - 0.0005;
scene.add( sol );

// ---------- utilidades ----------
// azar con semilla: la isla sale igual en cada carga
let semilla = 7;
const azar = () => ( semilla = ( semilla * 16807 ) % 2147483647 ) / 2147483647;

const material = ( color, extra = {} ) => new THREE.MeshStandardMaterial( { color, roughness: 0.9, flatShading: true, ...extra } );

function pieza( geometria, mat, x, y, z, padre ) {

	const m = new THREE.Mesh( geometria, mat );
	m.position.set( x, y, z );
	m.castShadow = m.receiveShadow = true;
	padre.add( m );
	return m;

}

// deforma vértices según su posición, así no se abren las uniones
function irregular( geometria, fuerza ) {

	const p = geometria.attributes.position;
	const ruido = ( a, b, c ) => Math.sin( a * 12.9898 + b * 78.233 + c * 37.719 ) * 43758.5453 % 1;

	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		if ( Math.hypot( x, z ) < 0.01 ) continue;
		const k = 1 + ruido( Math.round( x * 100 ) / 100, Math.round( y * 100 ) / 100, Math.round( z * 100 ) / 100 ) * fuerza;
		p.setXYZ( i, x * k, y, z * k );

	}

	geometria.computeVertexNormals();
	return geometria;

}

const isla = new THREE.Group();
scene.add( isla );

// ---------- terreno ----------
pieza( irregular( new THREE.CylinderGeometry( 5.2, 5, 0.6, 26 ), 0.07 ), material( 0x6da34d ), 0, - 0.3, 0, isla );
pieza( irregular( new THREE.CylinderGeometry( 5, 4.3, 0.9, 26 ), 0.09 ), material( 0x7a5136 ), 0, - 1.05, 0, isla );
const roca = pieza( irregular( new THREE.ConeGeometry( 4.35, 5, 18, 6 ), 0.22 ), material( 0x5d5560 ), 0, - 4, 0, isla );
roca.rotation.x = Math.PI;

// ---------- casa ----------
const casa = new THREE.Group();
casa.position.set( - 0.6, 0, - 0.5 );
casa.rotation.y = 0.55;
isla.add( casa );

const pared = material( 0xe8d5b5 ), madera = material( 0x6b3f28 ), teja = material( 0xa8402f );
const vidrio = material( 0xffd28a, { emissive: 0xffa531, emissiveIntensity: 2.2 } );

// paredes sueltas, con el hueco de la puerta (0.9 x 1.2) en el frente
const muro = ( ancho, alto, fondo, x, y, z, mat = pared ) => pieza( new THREE.BoxGeometry( ancho, alto, fondo ), mat, x, y, z, casa );
muro( 2.6, 1.6, 0.08, 0, 0.8, - 0.96 );
muro( 0.08, 1.6, 1.84, - 1.26, 0.8, 0 );
muro( 0.08, 1.6, 1.84, 1.26, 0.8, 0 );
muro( 0.85, 1.6, 0.08, - 0.875, 0.8, 0.96 );
muro( 0.85, 1.6, 0.08, 0.875, 0.8, 0.96 );
muro( 0.9, 0.4, 0.08, 0, 1.4, 0.96 );

// ---------- interior ----------
const interior = material( 0xf2c98f, { emissive: 0x6b4018, emissiveIntensity: 0.35 } );
muro( 2.44, 1.5, 0.02, 0, 0.77, - 0.91, interior );
muro( 0.02, 1.5, 1.82, - 1.21, 0.77, 0, interior );
muro( 0.02, 1.5, 1.82, 1.21, 0.77, 0, interior );
muro( 2.44, 0.05, 1.84, 0, 0.025, 0, material( 0x9a6238 ) ); // piso
muro( 2.44, 0.03, 1.84, 0, 1.53, 0, interior ); // techo
muro( 1, 0.012, 0.9, 0, 0.058, 0.05, material( 0x2b5fb8 ) ); // alfombra
muro( 0.55, 0.22, 0.9, - 0.9, 0.16, - 0.4, material( 0x04a56a ) ); // cama
muro( 0.5, 0.1, 0.22, - 0.9, 0.32, - 0.74, material( 0xffffff ) ); // almohada
muro( 0.5, 0.05, 0.4, 0.9, 0.42, - 0.55, madera ); // mesa
muro( 0.08, 0.36, 0.08, 0.9, 0.22, - 0.55, madera );
pieza( new THREE.ConeGeometry( 0.13, 0.17, 8 ), vidrio, 0.9, 0.66, - 0.55, casa ); // velador
muro( 0.04, 0.2, 0.04, 0.9, 0.52, - 0.55, madera );
muro( 0.6, 0.42, 0.04, 0, 1.02, - 0.89, madera ); // cuadro
muro( 0.52, 0.34, 0.02, 0, 1.02, - 0.865, material( 0x000000 ) );

for ( const [ giro, color ] of [[ 0.75, 0x006cff ], [ - 0.75, 0x04a56a ]] ) {

	muro( 0.06, 0.3, 0.02, 0, 1.02, - 0.85, material( color, { emissive: color, emissiveIntensity: 0.5 } ) ).rotation.z = giro;

}

const luzInterior = new THREE.PointLight( 0xffc27a, 2.5, 3.5 );
luzInterior.position.set( 0, 1.25, 0.1 );
casa.add( luzInterior );

const perfil = new THREE.Shape();
perfil.moveTo( - 1.6, 0 );
perfil.lineTo( 0, 1.15 );
perfil.lineTo( 1.6, 0 );
perfil.closePath();
pieza( new THREE.ExtrudeGeometry( perfil, { depth: 2.4, bevelEnabled: false } ), teja, 0, 1.55, - 1.2, casa );

// puerta: gira desde la bisagra izquierda
const hoja = new THREE.Group();
hoja.position.set( - 0.45, 0, 1.02 );
casa.add( hoja );
pieza( new THREE.BoxGeometry( 0.9, 1.19, 0.07 ), madera, 0.45, 0.6, 0, hoja );
pieza( new THREE.SphereGeometry( 0.05 ), vidrio, 0.75, 0.6, 0.07, hoja );

for ( const [ x, y, z, giro ] of [[ - 0.82, 0.9, 1.01, 0 ], [ 0.82, 0.9, 1.01, 0 ], [ 0, 2.05, 1.21, 0 ], [ 1.31, 0.9, 0, Math.PI / 2 ], [ - 1.31, 0.9, 0, Math.PI / 2 ], [ 0, 0.9, - 1.01, 0 ]] ) {

	const ventana = new THREE.Group();
	ventana.position.set( x, y, z );
	ventana.rotation.y = giro;
	casa.add( ventana );
	pieza( new THREE.BoxGeometry( 0.52, 0.52, 0.04 ), vidrio, 0, 0, 0, ventana ).castShadow = false;
	pieza( new THREE.BoxGeometry( 0.56, 0.05, 0.06 ), madera, 0, 0, 0, ventana );
	pieza( new THREE.BoxGeometry( 0.05, 0.56, 0.06 ), madera, 0, 0, 0, ventana );

}

pieza( new THREE.BoxGeometry( 0.36, 1, 0.36 ), material( 0x8a6a60 ), 0.75, 2.4, - 0.5, casa );

const luzCasa = new THREE.PointLight( 0xffa640, 9, 8 );
luzCasa.position.set( 0, 1, 1.7 );
casa.add( luzCasa );

// humo de la chimenea
const humo = Array.from( { length: 6 }, ( _, i ) => {

	const m = new THREE.Mesh( new THREE.IcosahedronGeometry( 0.18, 0 ),
		new THREE.MeshStandardMaterial( { color: 0xd9d3dd, transparent: true, flatShading: true } ) );
	m.userData.fase = i / 6;
	casa.add( m );
	return m;

} );

// ---------- sendero y faroles ----------
const puerta = new THREE.Vector3( 0, 0, 1.25 ).applyEuler( casa.rotation ).add( casa.position );
const salida = new THREE.Vector3( Math.sin( 0.55 ), 0, Math.cos( 0.55 ) );
const costado = new THREE.Vector3( salida.z, 0, - salida.x );

for ( let i = 0; i < 6; i ++ ) {

	const p = puerta.clone().addScaledVector( salida, i * 0.6 ).addScaledVector( costado, Math.sin( i * 1.4 ) * 0.14 );
	pieza( new THREE.CylinderGeometry( 0.26, 0.28, 0.06, 7 ), material( 0xb9ab97 ), p.x, 0.02, p.z, isla );

}

const poste = material( 0x2e2a33 );

for ( const [ avance, lado ] of [[ 0.7, 0.8 ], [ 2.5, - 0.8 ]] ) {

	const p = puerta.clone().addScaledVector( salida, avance ).addScaledVector( costado, lado );
	pieza( new THREE.CylinderGeometry( 0.05, 0.07, 1.1, 6 ), poste, p.x, 0.55, p.z, isla );
	pieza( new THREE.BoxGeometry( 0.24, 0.26, 0.24 ), vidrio, p.x, 1.22, p.z, isla ).castShadow = false;
	pieza( new THREE.ConeGeometry( 0.24, 0.18, 4 ), poste, p.x, 1.44, p.z, isla );
	const luz = new THREE.PointLight( 0xffb347, 5, 6 );
	luz.position.set( p.x, 1.22, p.z );
	isla.add( luz );

}

// luz cálida detrás de la casa
const luzPatio = new THREE.PointLight( 0xffa640, 7, 7 );
luzPatio.position.set( 0, 1.1, - 1.9 );
casa.add( luzPatio );

// ---------- árboles ----------
const hojas = [ 0x2f6b45, 0x3f7f4a, 0x567d3a, 0xd9803f ].map( c => material( c ) );

function arbol( x, z, escala, pino ) {

	const g = new THREE.Group();
	g.position.set( x, 0, z );
	g.scale.setScalar( escala );
	g.rotation.y = azar() * Math.PI * 2;
	isla.add( g );
	pieza( new THREE.CylinderGeometry( 0.12, 0.18, 0.8, 6 ), madera, 0, 0.4, 0, g );

	if ( pino ) {

		const verde = hojas[ Math.floor( azar() * 2 ) ];
		[[ 0.75, 0.95, 1 ], [ 0.6, 0.85, 1.5 ], [ 0.42, 0.75, 1.95 ]].forEach( ( [ r, h, y ] ) =>
			pieza( new THREE.ConeGeometry( r, h, 8 ), verde, 0, y, 0, g ) );

	} else {

		const copa = hojas[ 2 + Math.floor( azar() * 2 ) ];
		pieza( new THREE.IcosahedronGeometry( 0.7, 0 ), copa, 0, 1.25, 0, g );
		pieza( new THREE.IcosahedronGeometry( 0.45, 0 ), copa, 0.35, 1.7, 0.1, g );

	}

}

[
	[ - 3.6, - 1.6, 1.25, true ], [ - 2.6, - 3.2, 1, true ], [ - 0.6, - 3.9, 1.15, true ], [ 1.6, - 3.4, 0.9, false ],
	[ 3.4, - 2.2, 1.2, true ], [ 4, - 0.4, 0.85, true ], [ - 4, 0.8, 0.95, false ], [ - 2.9, 2.6, 0.8, true ],
	[ 3.6, 1.7, 1, false ], [ - 1.3, 3.7, 0.55, false ]
].forEach( a => arbol( ...a ) );

// piedras y flores
for ( let i = 0; i < 90; i ++ ) {

	const angulo = azar() * Math.PI * 2, radio = 2.6 + azar() * 2.1;
	const x = Math.cos( angulo ) * radio, z = Math.sin( angulo ) * radio;

	if ( i < 12 ) pieza( new THREE.DodecahedronGeometry( 0.12 + azar() * 0.18 ), material( 0x8d8794 ), x, 0.08, z, isla );
	else pieza( new THREE.IcosahedronGeometry( 0.06, 0 ), material( [ 0xf6e27f, 0xf2a7c0, 0xffffff ][ i % 3 ] ), x, 0.07, z, isla );

}

// ---------- rocas sueltas y nubes ----------
const flotantes = [[ - 7, - 1.5, 2, 0.7 ], [ 6.8, - 2.6, - 2.5, 0.9 ], [ 2, - 4.8, 6, 0.5 ], [ - 4, - 4.2, - 5, 0.6 ]].map( ( [ x, y, z, r ] ) => {

	const m = pieza( new THREE.DodecahedronGeometry( r ), material( 0x5d5560 ), x, y, z, scene );
	m.userData.y = y;
	return m;

} );

const nubes = new THREE.Group();
scene.add( nubes );
const algodon = material( 0xf4cfc4, { transparent: true, opacity: 0.75 } );

for ( let i = 0; i < 8; i ++ ) {

	const angulo = i / 8 * Math.PI * 2, radio = 14 + azar() * 7;
	const nube = new THREE.Group();
	nube.position.set( Math.cos( angulo ) * radio, - 5 + azar() * 7, Math.sin( angulo ) * radio );
	nubes.add( nube );

	for ( let j = 0; j < 4; j ++ ) {

		const bola = new THREE.Mesh( new THREE.IcosahedronGeometry( 0.5 + azar() * 0.5, 1 ), algodon );
		bola.position.set( j * 0.8 - 1.2, azar() * 0.3, azar() * 0.6 );
		bola.scale.y = 0.6;
		nube.add( bola );

	}

}

// ---------- estrellas y luciérnagas ----------
function puntos( cantidad, ubicar, color, tamano, padre ) {

	const datos = [];
	for ( let i = 0; i < cantidad; i ++ ) datos.push( ...ubicar() );
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( datos, 3 ) );
	const p = new THREE.Points( g, new THREE.PointsMaterial( { color, size: tamano, transparent: true } ) );
	padre.add( p );
	return p;

}

puntos( 350, () => new THREE.Vector3().setFromSphericalCoords( 120, azar() * Math.PI * 0.42, azar() * Math.PI * 2 ).toArray(), 0xffffff, 0.45, scene );
const luciernagas = puntos( 45, () => [ ( azar() - 0.5 ) * 9, 0.4 + azar() * 2.4, ( azar() - 0.5 ) * 9 ], 0xffe08a, 0.09, isla );

// ---------- animación ----------
const calma = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
if ( calma ) controls.autoRotateSpeed = 0.3;

// la X de iFix, que vive en la casa
const personaje = crearPersonaje( { isla, camera, controls, puerta, salida, costado, hoja } );

renderer.setAnimationLoop( ( ms ) => {

	const t = ms / 1000;

	isla.position.y = Math.sin( t * 0.6 ) * 0.15;
	nubes.rotation.y = t * 0.015;
	flotantes.forEach( ( m, i ) => {

		m.position.y = m.userData.y + Math.sin( t * 0.8 + i * 2 ) * 0.3;
		m.rotation.set( t * 0.1 + i, t * 0.15, 0 );

	} );

	humo.forEach( ( m ) => {

		const f = ( t * 0.18 + m.userData.fase ) % 1;
		m.position.set( 0.75 + f * f * 0.7, 2.95 + f * 1.8, - 0.5 );
		m.scale.setScalar( 0.5 + f * 1.2 );
		m.material.opacity = 0.55 * ( 1 - f );

	} );

	luciernagas.position.y = Math.sin( t * 1.3 ) * 0.12;
	luciernagas.material.opacity = 0.65 + Math.sin( t * 3 ) * 0.35;
	luzCasa.intensity = 9 + Math.sin( t * 7 ) * 0.4 + Math.sin( t * 13 ) * 0.25;

	personaje( t );

	controls.update();
	renderer.render( scene, camera );

} );

window.addEventListener( 'resize', () => {

	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );

} );

// ayuda en pantalla
const ayuda = document.createElement( 'div' );
ayuda.textContent = 'Arrastrá para girar · Rueda para acercarte';
ayuda.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(10,12,28,.6);color:#fff;font:14px system-ui,sans-serif;white-space:nowrap;pointer-events:none';
document.body.appendChild( ayuda );
