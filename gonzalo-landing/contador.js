// Contador general de consultas, compartido entre todos los usuarios (ver api/consultas.js).
// Cualquier herramienta nueva solo tiene que llamar a contar( 'su-id', 'lo que se buscó' ).

const API = '/api/consultas';
const ultima = {};
const espera = {};
let total = null; // null: todavía no se pudo leer

export const leerTotal = () => total;

async function pedir( metodo ) {

	try {

		const r = await fetch( API, { method: metodo, cache: 'no-store', keepalive: true } );
		if ( ! r.ok ) return;
		const dato = await r.json();
		// las respuestas pueden llegar desordenadas y el total nunca baja
		total = Math.max( total ?? 0, dato.total );
		dispatchEvent( new Event( 'consulta' ) );

	} catch {} // sin conexión queda el último número conocido

}

// Total de usos por herramienta (lo ve solo el administrador en reportes.html). No identifica al usuario.
export function registrar( herramienta ) {

	fetch( '/api/uso', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( { herramienta } ) } ).catch( () => {} );

}
// Para buscadores que no suman al contador general: cuenta cuando se termina de escribir (desde 2 letras).
export function registrarBusqueda( herramienta, busqueda ) {

	clearTimeout( espera[ herramienta ] );
	if ( busqueda.length < 2 ) return void delete ultima[ herramienta ];

	espera[ herramienta ] = setTimeout( () => {

		if ( ultima[ herramienta ] === busqueda ) return;
		ultima[ herramienta ] = busqueda;
		registrar( herramienta );

	}, 1500 );

}

export function sumar( herramienta ) {

	pedir( 'POST' );
	if ( herramienta ) registrar( herramienta );

}

// Espera a que el usuario termine de escribir, y no repite la misma búsqueda seguida.
export function contar( herramienta, busqueda ) {

	clearTimeout( espera[ herramienta ] );
	if ( ! busqueda ) return void delete ultima[ herramienta ];

	espera[ herramienta ] = setTimeout( () => {

		if ( ultima[ herramienta ] === busqueda ) return;
		ultima[ herramienta ] = busqueda;

		sumar( herramienta );

	}, 1200 );

}

// para ver lo que consultan otros dispositivos
pedir( 'GET' );
setInterval( () => { if ( ! document.hidden ) pedir( 'GET' ); }, 30000 );
document.addEventListener( 'visibilitychange', () => { if ( ! document.hidden ) pedir( 'GET' ); } );
