// Blog del técnico: lista con buscador (#blog) y cada entrada paso a paso (#blog/id). Se publica desde publicar.html.

import { leerMeGusta, alternar, pulgar } from './megusta.js';

const crear = ( etiqueta, props = {} ) => Object.assign( document.createElement( etiqueta ), props );
const sinAcentos = ( t ) => t.normalize( 'NFD' ).replace( /[̀-ͯ]/g, '' ).toLowerCase();
const dia = ( f ) => new Date( f ).toLocaleDateString( 'es-AR' );
const foto = ( id, alt ) => crear( 'img', { src: '/api/blog?foto=' + encodeURIComponent( id ), alt, loading: 'lazy' } );

async function pedir( consulta ) {

	const r = await fetch( '/api/blog' + consulta, { cache: 'no-store' } );
	if ( ! r.ok ) throw new Error( r.status );
	return r.json();

}

let turno = 0; // si se cambia de vista antes de que llegue la respuesta, se descarta

export async function verBlog( raiz, id ) {

	const este = ++turno;
	raiz.replaceChildren( crear( 'p', { className: 'sub', textContent: 'Cargando…' } ) );
	try {

		// los Me gusta son un extra: si no cargan, el blog se ve igual
		const [ datos, likes ] = await Promise.all( [ pedir( id ? '?id=' + encodeURIComponent( id ) : '' ), leerMeGusta().catch( () => null ) ] );
		if ( este !== turno ) return;
		raiz.replaceChildren( ...( id ? entrada( datos.entrada, likes ) : lista( datos.entradas, likes ) ) );

	} catch {

		if ( este !== turno ) return;
		raiz.replaceChildren( crear( 'div', { className: 'vacio', textContent: id ? 'No se encontró esta entrada.' : 'No se pudo cargar el blog.' } ) );
		if ( id ) raiz.prepend( volver() );

	}

}

const volver = () => crear( 'a', { className: 'pie-reporte blogVolver', href: '#blog', textContent: '← Todas las entradas' } );

const cantidad = ( n ) => n === 1 ? '1 Me gusta' : n + ' Me gusta';

function lista( entradas, likes ) {

	if ( ! entradas.length ) return [ crear( 'div', { className: 'vacio', textContent: 'Todavía no hay entradas publicadas.' } ) ];

	const tarjetas = entradas.map( ( e ) => {

		const a = crear( 'a', { className: 'blogItem', href: '#blog/' + e.id } );
		if ( e.portada ) a.append( foto( e.portada, '' ) );
		a.append( crear( 'b', { textContent: e.titulo } ), crear( 'small', { textContent: [ e.modelo, dia( e.fecha ) ].filter( Boolean ).join( ' · ' ) } ) );
		if ( e.falla ) a.append( crear( 'span', { textContent: e.falla } ) );
		if ( likes ) {

			const mini = crear( 'em', { className: 'mgMini', title: cantidad( likes.cuentas[ e.id ] ?? 0 ) } );
			mini.innerHTML = pulgar + '<i></i>';
			mini.lastChild.textContent = likes.cuentas[ e.id ] ?? 0;
			a.append( mini );

		}

		return a;

	} );

	const buscar = crear( 'input', { type: 'search', placeholder: 'Ej.: 13 Pro o no enciende', autocomplete: 'off' } );
	const campo = crear( 'label', { className: 'campo blogBuscar', textContent: 'Buscar por modelo o falla' } );
	campo.append( buscar );
	const grilla = crear( 'div', { className: 'blogGrilla' } );
	grilla.append( ...tarjetas );
	const nada = crear( 'p', { className: 'sub', textContent: 'No hay entradas que coincidan.', hidden: true } );
	buscar.oninput = () => {

		const q = sinAcentos( buscar.value.trim() );
		tarjetas.forEach( ( t, i ) => t.hidden = ! sinAcentos( [ entradas[ i ].titulo, entradas[ i ].modelo, entradas[ i ].falla ].join( ' ' ) ).includes( q ) );
		nada.hidden = tarjetas.some( ( t ) => ! t.hidden );

	};

	return [ campo, grilla, nada ];

}

function ampliar( ids, n ) {

	const ver = crear( 'dialog', { className: 'visorFoto', ariaLabel: 'Foto ampliada' } );
	const img = crear( 'img' );
	const cuenta = crear( 'span' );
	const mostrar = ( paso ) => {

		n = ( n + paso + ids.length ) % ids.length;
		img.src = '/api/blog?foto=' + encodeURIComponent( ids[ n ] );
		img.alt = 'Foto ' + ( n + 1 ) + ' de ' + ids.length;
		cuenta.textContent = ( n + 1 ) + ' / ' + ids.length;

	};

	const boton = ( clase, texto, nombre, alTocar ) => crear( 'button', { type: 'button', className: clase, textContent: texto, ariaLabel: nombre, onclick: alTocar } );
	ver.append( img, boton( 'cerrar', '×', 'Cerrar', () => ver.close() ) );
	if ( ids.length > 1 ) ver.append( boton( 'ant', '‹', 'Foto anterior', () => mostrar( - 1 ) ), boton( 'sig', '›', 'Foto siguiente', () => mostrar( 1 ) ), cuenta );

	const cerrar = () => ver.close();
	ver.onclick = ( ev ) => ev.target === ver && ver.close(); // tocar afuera de la foto
	ver.onkeydown = ( ev ) => {

		if ( ev.key === 'Escape' ) ver.close();
		if ( ids.length < 2 ) return;
		if ( ev.key === 'ArrowLeft' ) mostrar( - 1 );
		if ( ev.key === 'ArrowRight' ) mostrar( 1 );

	};

	ver.onclose = () => {

		removeEventListener( 'hashchange', cerrar );
		ver.remove();

	};

	addEventListener( 'hashchange', cerrar ); // el botón atrás también la cierra
	mostrar( 0 );
	document.body.append( ver );
	ver.showModal();

}

// botón "Me gusta" de una reparación: muestra la cuenta y suma o saca el de esta persona
function botonMeGusta( id, likes ) {

	let cuenta = likes.cuentas[ id ] ?? 0;
	let activo = likes.mios.includes( id );
	let ocupado = false;
	const b = crear( 'button', { type: 'button', className: 'meGusta' } );
	const pintar = () => {

		b.setAttribute( 'aria-pressed', activo );
		b.innerHTML = pulgar + '<span>Me gusta</span><b></b>';
		b.lastChild.textContent = cuenta;
		b.title = activo ? 'Sacar mi Me gusta' : 'Me gusta esta reparación';
		b.ariaLabel = ( activo ? 'Sacar mi Me gusta. ' : 'Dar Me gusta. ' ) + cantidad( cuenta );

	};

	b.onclick = async () => {

		if ( ocupado ) return;
		ocupado = true;
		try {

			const r = await alternar( id );
			cuenta = r.cuentas[ id ] ?? cuenta;
			activo = r.meGusta;

		} catch {

			b.title = 'No se pudo guardar, probá de nuevo';

		}

		ocupado = false;
		pintar();

	};

	pintar();
	return b;

}

function entrada( e, likes ) {

	const caja = crear( 'article', { className: 'guia blogEntrada' } );
	caja.append( crear( 'h2', { textContent: e.titulo } ), crear( 'small', { className: 'sub', textContent: [ e.modelo, dia( e.fecha ) ].filter( Boolean ).join( ' · ' ) } ) );
	if ( likes ) caja.append( botonMeGusta( e.id, likes ) );
	if ( e.falla ) caja.append( crear( 'p', { className: 'nota', textContent: e.falla } ) );
	const todas = e.pasos.flatMap( ( p ) => p.fotos ); // para pasar de una a otra en grande
	e.pasos.forEach( ( p, i ) => {

		const paso = crear( 'section', { className: 'ficha' } );
		paso.append( crear( 'h3', { textContent: 'Paso ' + ( i + 1 ) } ) );
		if ( p.texto ) paso.append( crear( 'p', { textContent: p.texto } ) );
		if ( p.fotos.length ) {

			// miniaturas: al tocar una se ve en grande en la misma página
			const tira = crear( 'div', { className: 'blogFotos' } );
			for ( const id of p.fotos ) {

				const b = crear( 'button', { type: 'button', ariaLabel: 'Ver foto en grande' } );
				b.append( foto( id, 'Foto del paso ' + ( i + 1 ) ) );
				b.onclick = () => ampliar( todas, todas.indexOf( id ) );
				tira.append( b );

			}

			paso.append( tira );

		}

		caja.append( paso );

	} );
	return [ volver(), caja ];

}
