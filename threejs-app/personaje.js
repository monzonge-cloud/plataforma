import * as THREE from 'three';

// Coordenadas tomadas del logo de iFix. Centro de la X y su alto.
const CX = 1225.85, CY = 566.65, ALTO = 208.7;
const punto = ( [ x, y ] ) => new THREE.Vector2( ( x - CX ) / ALTO, - ( y - CY ) / ALTO );

const extruir = ( formas, color, fondo = 0.22 ) => {

	const g = new THREE.ExtrudeGeometry( formas, { depth: fondo, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments: 3, curveSegments: 24 } );
	g.translate( 0, 0, - fondo / 2 );
	const m = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { color, emissive: color, emissiveIntensity: 0.22, roughness: 0.45 } ) );
	m.castShadow = true;
	return m;

};

const poligono = ( puntos ) => new THREE.Shape( puntos.map( punto ) );
const esfera = ( radio, color, padre, x, y, z ) => {

	const m = new THREE.Mesh( new THREE.SphereGeometry( radio, 24, 18 ), new THREE.MeshStandardMaterial( { color, roughness: 0.35 } ) );
	m.position.set( x, y, z );
	m.castShadow = true;
	padre.add( m );
	return m;

};

function crearX() {

	const raiz = new THREE.Group(); // posición en la isla
	const cuerpo = new THREE.Group(); // saltos y balanceo
	raiz.add( cuerpo );

	// cada trazo de la X es un miembro que pivota en el centro
	const miembro = ( puntos, color, extremo, colorExtremo ) => {

		const g = new THREE.Group();
		g.add( extruir( poligono( puntos ), color ) );
		const p = punto( extremo );
		const punta = esfera( 0.11, colorExtremo, g, p.x, p.y, 0 );
		cuerpo.add( g );
		return { g, punta };

	};

	const brazoI = miembro( [[ 1109.3, 462.3 ], [ 1168.1, 462.3 ], [ 1255, 566.5 ], [ 1196.3, 566.5 ]], 0x006cff, [ 1138, 462 ], 0xffffff );
	const brazoD = miembro( [[ 1283.6, 462.3 ], [ 1342.4, 462.3 ], [ 1269.8, 549.3 ], [ 1240.2, 514.2 ]], 0x04a56a, [ 1313, 462 ], 0xffffff );
	const piernaI = miembro( [[ 1196.3, 566.5 ], [ 1255, 566.5 ], [ 1168.1, 671 ], [ 1109.3, 671 ]], 0x006cff, [ 1138, 671 ], 0x20242c );
	const piernaD = miembro( [[ 1269.8, 583.8 ], [ 1342.4, 671 ], [ 1283.6, 671 ], [ 1240.2, 619 ]], 0x04a56a, [ 1313, 671 ], 0x20242c );
	piernaI.punta.scale.set( 1.2, 0.7, 1.6 );
	piernaD.punta.scale.set( 1.2, 0.7, 1.6 );

	// ojitos y sonrisa
	const cara = new THREE.Group();
	cara.position.set( 0, 0.04, 0.17 );
	cuerpo.add( cara );

	const ojos = [ - 0.13, 0.13 ].map( ( x ) => {

		const ojo = new THREE.Group();
		ojo.position.set( x, 0.07, 0 );
		cara.add( ojo );
		esfera( 0.115, 0xffffff, ojo, 0, 0, 0 );
		esfera( 0.055, 0x10131a, ojo, 0, - 0.005, 0.085 );
		esfera( 0.018, 0xffffff, ojo, 0.022, 0.022, 0.135 );
		return ojo;

	} );

	const boca = new THREE.Mesh( new THREE.TorusGeometry( 0.065, 0.017, 8, 20, Math.PI ),
		new THREE.MeshStandardMaterial( { color: 0x10131a } ) );
	boca.position.set( 0, - 0.08, 0.02 );
	boca.rotation.z = Math.PI;
	cara.add( boca );

	return { raiz, cuerpo, cara, ojos, brazoI, brazoD, piernaI, piernaD };

}

// las letras "iFi" del logo
function crearLetras() {

	const g = new THREE.Group();
	const rect = ( x, y, w, h ) => poligono( [[ x, y ], [ x + w, y ], [ x + w, y + h ], [ x, y + h ]] );
	const punto_i = ( x ) => {

		const s = new THREE.Shape();
		const c = punto( [ x, 401 ] );
		s.absellipse( c.x, c.y, 30.6 / ALTO, 28 / ALTO, 0, Math.PI * 2 );
		return s;

	};

	const efe = poligono( [[ 796.7, 394 ], [ 985.8, 394 ], [ 985.8, 439.2 ], [ 847.2, 439.2 ], [ 847.2, 518.9 ], [ 966.8, 518.9 ], [ 966.8, 561.5 ], [ 847.2, 561.5 ], [ 847.2, 669.8 ], [ 796.7, 669.8 ]] );
	g.add( extruir( [ punto_i( 710.7 ), rect( 686, 461.5, 49.3, 208.3 ), efe, punto_i( 1050.7 ), rect( 1026, 461.5, 49.3, 208.3 ) ], 0xffffff ) );
	return g;

}

const suave = ( a, b, t ) => THREE.MathUtils.smoothstep( t, a, b );

export function crearPersonaje( { isla, camera, controls, puerta, salida, costado, hoja } ) {

	const x = crearX();
	const letras = crearLetras();
	isla.add( x.raiz, letras );

	const ESCALA = 0.66; // tamaño de la persona: entra por la puerta de 0.9 x 1.2
	const GRANDE = 1.5; // tamaño del logo
	const suelo = 0.5 * ESCALA + 0.07;

	const enSuelo = ( avance, lado ) => puerta.clone().addScaledVector( salida, avance ).addScaledVector( costado, lado ).setY( suelo );
	const adentro = enSuelo( - 0.95, 0 ), umbral = enSuelo( 0.95, 0 );
	const patio = enSuelo( 2.1, 0 ), jardin = enSuelo( 2.1, 1.25 );

	const frente = Math.atan2( salida.x, salida.z );
	const lugarLogo = enSuelo( 2.1, 0 ).setY( 3.3 );
	// el logo completo queda centrado: el centro de la X está a la derecha de "iFix"
	const haciaDerecha = new THREE.Vector3( Math.cos( frente ), 0, - Math.sin( frente ) );
	const lugarX = lugarLogo.clone().addScaledVector( haciaDerecha, ( CX - 1011 ) / ALTO * GRANDE );

	let inicio = null, camaraLibre = false, reloj = 0;

	// acerca la cámara a la puerta y adelanta hasta el momento en que la X entra
	function verPuerta() {

		inicio = reloj - ( 5.2 + 13.5 );
		camaraLibre = true;
		controls.autoRotate = false;
		controls.target.copy( puerta ).setY( 0.7 );
		camera.position.copy( controls.target ).addScaledVector( salida, 7 );
		camera.position.y += 1.3;

	}

	function reiniciar() {

		inicio = null;
		camaraLibre = false;
		controls.autoRotate = false;
		const lejos = 17 * Math.max( 1, 1.25 / camera.aspect );
		controls.target.set( 0, 1.2, 0 );
		camera.position.set( salida.x, 0.25, salida.z ).normalize().multiplyScalar( lejos ).add( controls.target );

	}

	controls.addEventListener( 'start', () => camaraLibre = true );

	const boton = document.createElement( 'button' );
	boton.textContent = 'Ver la transformación';
	boton.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);padding:9px 18px;border:0;border-radius:999px;background:#006cff;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap';
	boton.addEventListener( 'click', reiniciar );

	const botonPuerta = boton.cloneNode();
	botonPuerta.textContent = 'Ver la puerta';
	botonPuerta.style.background = '#04a56a';
	botonPuerta.style.top = '60px';
	botonPuerta.addEventListener( 'click', verPuerta );
	document.body.append( boton, botonPuerta );

	const local = new THREE.Vector3();
	const mirarCamara = () => {

		local.copy( camera.position ).sub( isla.position );
		return Math.atan2( local.x - x.raiz.position.x, local.z - x.raiz.position.z );

	};

	const girarHacia = ( angulo, k = 0.15 ) => {

		const d = Math.atan2( Math.sin( angulo - x.raiz.rotation.y ), Math.cos( angulo - x.raiz.rotation.y ) );
		x.raiz.rotation.y += d * k;

	};

	function caminar( desde, hasta, f, t ) {

		x.raiz.position.lerpVectors( desde, hasta, f );
		girarHacia( Math.atan2( hasta.x - desde.x, hasta.z - desde.z ) );
		const paso = Math.sin( t * 10 );
		x.piernaI.g.rotation.x = paso * 0.65;
		x.piernaD.g.rotation.x = - paso * 0.65;
		x.brazoI.g.rotation.x = - paso * 0.45;
		x.brazoD.g.rotation.x = paso * 0.45;
		x.cuerpo.position.y = Math.abs( paso ) * 0.07;

	}

	reiniciar();

	return function actualizar( ahora ) {

		reloj = ahora;
		let abierta = 0; // 0 cerrada, 1 abierta
		if ( inicio === null ) inicio = ahora;
		const t = ahora - inicio;

		for ( const m of [ x.brazoI, x.brazoD, x.piernaI, x.piernaD ] ) m.g.rotation.set( 0, 0, 0 );
		x.cuerpo.position.set( 0, 0, 0 );
		x.cuerpo.rotation.set( 0, 0, 0 );
		let tamano = ESCALA;

		// la cara, las manos y los pies aparecen al transformarse
		const vida = suave( 2.2, 3, t );
		const rebote = vida + Math.sin( vida * Math.PI ) * 0.35;
		x.cara.scale.setScalar( Math.max( 0.001, rebote ) );
		x.cara.visible = vida > 0;
		for ( const m of [ x.brazoI, x.brazoD, x.piernaI, x.piernaD ] ) m.punta.visible = vida > 0.3;

		// parpadeo
		const parpadeo = ( t % 3.4 ) > 3.25 ? 0.1 : 1;
		for ( const ojo of x.ojos ) ojo.scale.y = parpadeo;

		// las otras letras se van
		const seVan = suave( 3, 4, t );
		letras.visible = seVan < 1;
		letras.position.copy( lugarX ).setY( lugarX.y + seVan * 1.5 );
		letras.rotation.y = frente;
		letras.scale.setScalar( GRANDE * ( 1 - seVan ) + 0.001 );

		if ( t < 3.6 ) {

			// 1. es la X del logo, y cobra vida
			x.raiz.position.copy( lugarX );
			x.raiz.rotation.y = frente;
			x.cuerpo.rotation.z = Math.sin( t * 22 ) * 0.12 * suave( 1.6, 2, t ) * ( 1 - suave( 2.6, 3, t ) );
			tamano = GRANDE;

		} else if ( t < 5.2 ) {

			// 2. salta a la isla
			const f = suave( 3.6, 5.2, t );
			x.raiz.position.lerpVectors( lugarX, patio, f );
			x.raiz.position.y += Math.sin( f * Math.PI ) * 1.2;
			x.cuerpo.rotation.y = f * Math.PI * 2;
			x.raiz.rotation.y = frente;
			tamano = THREE.MathUtils.lerp( GRANDE, ESCALA, f );

		} else {

			// 3. vive en la isla: se repite para siempre
			if ( ! camaraLibre ) {

				camaraLibre = true;
				controls.autoRotate = true;

			}

			const c = ( t - 5.2 ) % 31;
			const tramo = ( abre, cierra ) => suave( abre, abre + 0.9, c ) * ( 1 - suave( cierra, cierra + 0.9, c ) );
			abierta = Math.max( tramo( 14.6, 21 ), tramo( 23.6, 27.6 ) );
			x.raiz.position.copy( patio );

			if ( c < 4 ) { // saluda

				girarHacia( mirarCamara() );
				x.brazoD.g.rotation.z = Math.sin( c * 9 ) * 0.35 - 0.15;

			} else if ( c < 7 ) caminar( patio, jardin, suave( 4, 7, c ), c ); // pasea
			else if ( c < 9.5 ) { // salta de alegría

				x.raiz.position.copy( jardin );
				girarHacia( mirarCamara() );
				const salto = Math.abs( Math.sin( ( c - 7 ) * Math.PI * 1.2 ) );
				x.cuerpo.position.y = salto * 0.45;
				x.brazoI.g.rotation.z = - salto * 0.25;
				x.brazoD.g.rotation.z = salto * 0.25;

			} else if ( c < 12.5 ) caminar( jardin, patio, suave( 9.5, 12.5, c ), c );
			else if ( c < 14.5 ) caminar( patio, umbral, suave( 12.5, 14.5, c ), c ); // vuelve a casa
			else if ( c < 15.6 ) { // espera que se abra la puerta

				x.raiz.position.copy( umbral );
				girarHacia( frente + Math.PI );

			} else if ( c < 18 ) caminar( umbral, adentro, suave( 15.6, 18, c ), c ); // entra
			else if ( c < 24.6 ) { // adentro: se da vuelta y saluda

				x.raiz.position.copy( adentro );
				girarHacia( frente );
				if ( c < 21 ) x.brazoD.g.rotation.z = Math.sin( c * 9 ) * 0.35 - 0.15;

			} else if ( c < 27 ) caminar( adentro, umbral, suave( 24.6, 27, c ), c ); // sale
			else if ( c < 29.5 ) caminar( umbral, patio, suave( 27, 29.5, c ), c );
			else girarHacia( mirarCamara() );

		}

		hoja.rotation.y = - 1.9 * abierta;
		x.raiz.visible = tamano > 0.02;
		x.raiz.scale.setScalar( Math.max( 0.001, tamano ) );

	};

}
