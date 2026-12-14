// Guía "no enciende". BORRADOR: corregir pasos y completar "referencia" con mediciones propias.
// Cada opción lleva a otro paso (ir) o termina en una conclusión (fin).
import { contar } from './contador.js';

const pasos = {
	visual: {
		titulo: 'Inspección visual',
		como: 'Con lupa o microscopio, buscá humedad, sulfato, golpes, piezas faltantes o reparaciones anteriores.',
		opciones: [
			{ texto: 'Hay daño o sulfato', fin: 'Limpiá y repará lo visible antes de medir. Después empezá la guía de nuevo.' },
			{ texto: 'Se ve bien', ir: 'pc' },
		],
	},
	pc: {
		titulo: 'Descartar lo externo',
		como: 'Probá con batería y pantalla que sepas que funcionan, intentá el reinicio forzado y conectalo a la computadora.',
		opciones: [
			{ texto: 'Enciende', fin: 'La falla estaba en la batería, la pantalla o un bloqueo. Confirmá cuál pieza fue.' },
			{ texto: 'La PC lo detecta (recuperación o DFU)', fin: 'La placa responde. Seguí por software, restauración y periféricos.' },
			{ texto: 'No responde', ir: 'corto' },
		],
	},
	corto: {
		titulo: 'Buscar cortos',
		como: 'Sin alimentación, medí en modo diodo las líneas principales: batería y VDD_MAIN.',
		opciones: [
			{ texto: 'Hay corto', fin: 'Localizá el componente que calienta (cámara térmica o resina) inyectando tensión con límite de corriente, sin superar la de esa línea.' },
			{ texto: 'Sin corto', ir: 'fuga' },
		],
	},
	fuga: {
		titulo: 'Consumo en fuente, sin pulsar encendido',
		como: 'Alimentá la placa con la fuente en el conector de batería y mirá el consumo antes de pulsar el botón.',
		opciones: [
			{ texto: 'Ya consume', fin: 'Hay una fuga en batería o VDD_MAIN. Buscá qué componente calienta.' },
			{ texto: 'No consume', ir: 'encendido' },
		],
	},
	encendido: {
		titulo: 'Consumo al pulsar encendido',
		como: 'Dispará el encendido y observá cómo se mueve el consumo.',
		opciones: [
			{ texto: 'No se mueve', fin: 'Revisá la línea del botón de encendido, su flex y conector, y la respuesta del PMU.' },
			{ texto: 'Sube y queda fijo', fin: 'El arranque se traba. Medí las líneas secundarias, los relojes y las señales de reset.' },
			{ texto: 'Varía como un arranque normal', fin: 'Probablemente arranca sin imagen. Revisá pantalla, retroiluminación y sus conectores.' },
		],
	},
};

const referencia = {}; // ej.: 'iPhone 11': { corto: 'tu valor medido en una placa sana' }

export const modelos = [
	'11', '11 Pro', '11 Pro Max', 'SE (2020)',
	'12 mini', '12', '12 Pro', '12 Pro Max',
	'13 mini', '13', '13 Pro', '13 Pro Max', 'SE (2022)',
	'14', '14 Plus', '14 Pro', '14 Pro Max',
	'15', '15 Plus', '15 Pro', '15 Pro Max',
	'16', '16 Plus', '16 Pro', '16 Pro Max', '16e',
	'17', 'Air', '17 Pro', '17 Pro Max', '17e',
	'18 Pro', '18 Pro Max', 'Duo',
].map( ( m ) => `iPhone ${ m }` );

// Lo que cambia según el modelo. Solo datos respaldados; no hay valores de medición.
const F = {
	ifixitDuo: [ 'iFixit: desarme del iPhone Duo', 'https://www.ifixit.com/News/119895/iphone-duo-teardown' ],
	ifixit18: [ 'iFixit: desarme del iPhone 18 Pro', 'https://www.ifixit.com/News/119329/inside-the-tiny-unfixable-eye-iphone-18-pro-and-pro-max-teardown' ],
	apple: [ 'Apple: problemas de batería, carga y encendido', 'https://support.apple.com/en-us/101969' ],
	reinicio: [ 'Apple: reinicio forzado', 'https://support.apple.com/guide/iphone/force-restart-iphone-iph8903c3ee6/ios' ],
};

function ficha( modelo ) {

	const n = modelo.replace( 'iPhone ', '' );
	const usbC = /^(1[5-8]|Air|Duo)/.test( n );
	const duo = n === 'Duo';
	const datos = [ `Puerto: ${ usbC ? 'USB-C' : 'Lightning' }` ];
	const notas = {};
	const fuentes = [ F.reinicio ];

	notas.pc = `Usá un cable ${ usbC ? 'USB-C' : 'Lightning' }. Reinicio forzado: ${ duo
		? 'pulsá y soltá el botón de volumen más cercano al lateral, después el otro, y mantené el botón lateral hasta ver la manzana.'
		: 'pulsá y soltá subir volumen, después bajar volumen, y mantené el botón lateral hasta ver la manzana.' }`;

	if ( n.startsWith( 'SE' ) ) {

		datos.push( 'Placa de una sola capa', 'Tiene botón de inicio' );
		fuentes.push( F.ifixitDuo );

	}

	if ( /^11/.test( n ) ) datos.push( 'Placa de doble capa (sándwich): una falla puede estar en la unión entre capas' );

	if ( /^18 Pro/.test( n ) ) {

		datos.push( 'Placa de doble capa, con la memoria NAND adentro del sándwich', 'El procesador A20 Pro está en la cara externa' );
		notas.visual = 'No separes las capas sin necesidad: hay riesgo de dañar la placa y los datos.';
		fuentes.push( F.ifixit18 );

	}

	if ( duo ) {

		datos.push( 'Dos baterías', 'Placa de una sola capa, más una placa de entradas y salidas', 'Un flex cruza la bisagra y lleva datos y energía' );
		notas.visual = 'Revisá también el flex de la bisagra y sus conectores.';
		notas.corto = 'Hay dos baterías: comprobá las dos conexiones y el flex de la bisagra.';
		notas.fuga = 'No asumas que alimentar un solo conector equivale a las dos baterías.';
		fuentes.push( F.ifixitDuo );

	}

	if ( /^(17|18|Air)/.test( n ) ) {

		datos.push( 'Si los pasos generales no aíslan la falla, el procedimiento oficial de Apple es cambiar la placa lógica' );
		fuentes.push( F.apple );

	}

	if ( /^(15( Plus)?|16( Plus| Pro| Pro Max|e)?|17e)$/.test( n ) ) {

		datos.push( 'Si no carga por cable y el puerto USB-C está dañado, Apple indica cambiar el conector' );
		fuentes.push( F.apple );

	}

	return { datos, notas, fuentes };

}

export function montarGuia( raiz ) {

	const campo = ( etiqueta, control ) => {

		const l = document.createElement( 'label' );
		l.className = 'campo';
		l.append( etiqueta, control );
		return l;

	};

	const buscador = document.createElement( 'input' );
	buscador.type = 'search';
	buscador.placeholder = 'Ej.: 13 pro';
	const menu = document.createElement( 'select' );
	const caja = document.createElement( 'div' );
	const filtros = document.createElement( 'div' );
	filtros.className = 'filtros';
	filtros.append( campo( 'Buscar modelo', buscador ), campo( 'Modelo', menu ) );
	raiz.replaceChildren( filtros, caja );

	let elegido = modelos[ 0 ];
	const historia = [];

	const crear = ( etiqueta, texto, clase ) => {

		const e = document.createElement( etiqueta );
		e.textContent = texto;
		if ( clase ) e.className = clase;
		return e;

	};

	const boton = ( texto, accion, clase = 'opcion' ) => {

		const b = crear( 'button', texto, clase );
		b.onclick = accion;
		return b;

	};

	function ver( id, conclusion ) {

		caja.replaceChildren( crear( 'div', `${ elegido } · No enciende · Borrador`, 'fecha' ) );
		for ( const h of historia ) caja.append( crear( 'p', `✓ ${ h }`, 'sub' ) );

		if ( conclusion ) {

			caja.append( crear( 'h2', 'Qué hacer' ), crear( 'p', conclusion ) );

		} else {

			const paso = pasos[ id ];
			caja.append( crear( 'h2', `${ historia.length + 1 }. ${ paso.titulo }` ), crear( 'p', paso.como ) );
			const nota = ficha( elegido ).notas[ id ];
			if ( nota ) caja.append( crear( 'p', `${ elegido }: ${ nota }`, 'nota' ) );
			const ref = referencia[ elegido ]?.[ id ];
			if ( ref ) caja.append( crear( 'p', `Referencia: ${ ref }`, 'sub' ) );

			for ( const o of paso.opciones ) caja.append( boton( o.texto, () => {

				historia.push( `${ paso.titulo }: ${ o.texto }` );
				ver( o.ir, o.fin );

			} ) );

		}

		if ( historia.length ) caja.append( boton( 'Empezar de nuevo', () => {

			historia.length = 0;
			ver( 'visual' );

		}, 'salir' ) );

		const { datos, fuentes } = ficha( elegido );
		const info = crear( 'div', '', 'ficha' );
		const lista = document.createElement( 'ul' );
		lista.append( ...datos.map( ( d ) => crear( 'li', d ) ) );
		info.append( crear( 'b', `Datos del ${ elegido }` ), lista,
			crear( 'p', 'Pasos generales, sin valores de referencia. Falta validarlos en el taller.', 'sub' ) );
		for ( const [ nombre, url ] of fuentes ) {

			const a = crear( 'a', nombre );
			a.href = url;
			a.target = '_blank';
			a.rel = 'noopener';
			info.append( a );

		}

		caja.append( info );

	}

	function elegir( modelo ) {

		elegido = modelo;
		historia.length = 0;
		if ( modelo ) return ver( 'visual' );
		caja.replaceChildren( crear( 'p', 'No hay ningún modelo con ese nombre.', 'sub' ) );

	}

	function filtrar() {

		// todas las palabras escritas tienen que estar en el nombre
		const palabras = buscador.value.toLowerCase().split( /\s+/ ).filter( Boolean );
		const lista = modelos.filter( ( m ) => palabras.every( ( p ) => m.toLowerCase().includes( p ) ) );
		menu.replaceChildren( ...lista.map( ( m ) => new Option( m, m ) ) );
		menu.disabled = ! lista.length;
		const exacto = lista.find( ( m ) => m.toLowerCase() === `iphone ${ palabras.join( ' ' ) }` );
		const nuevo = exacto ?? ( lista.includes( elegido ) ? elegido : lista[ 0 ] ?? '' );
		menu.value = nuevo;
		if ( nuevo !== elegido ) {

			elegir( nuevo );
			contar( 'asistente', nuevo );

		}

	}

	buscador.oninput = filtrar;
	menu.onchange = () => {

		elegir( menu.value );
		contar( 'asistente', menu.value );

	};
	filtrar();
	elegir( elegido );

}
