// Uso de cada herramienta por usuario. Todavía no hay cuentas: cada dispositivo se identifica con un código al azar
// (sin nombre, email ni IP guardada). POST suma un uso; GET los devuelve, solo con la clave privada de reportes.

const { createHash, timingSafeEqual } = require( 'crypto' );

// para sumar una herramienta nueva: agregarla acá y en la lista de nombres de reportes.html
const HERRAMIENTAS = [ 'poweron', 'dfu', 'swap', 'cronicas', 'boardid', 'nand', 'panic', 'asistente', 'boardview', 'proveedores' ];
const CODIGO = /^[0-9a-f]{32}$/;
const USUARIOS = 'uso:usuarios'; // ordenados por última actividad
const MAXIMO = 2000; // dispositivos que se guardan como mucho
const POR_HORA = 300; // usos por conexión y por hora

const huella = ( t ) => createHash( 'sha256' ).update( String( t ) ).digest();

async function redis( ...comando ) {

	const r = await fetch( process.env.KV_REST_API_URL, {
		method: 'POST',
		headers: { Authorization: `Bearer ${ process.env.KV_REST_API_TOKEN }` },
		body: JSON.stringify( comando ),
	} );
	if ( ! r.ok ) throw new Error( `redis ${ r.status }` );
	return ( await r.json() ).result;

}

async function excedido( clave, tope, segundos ) {

	const n = await redis( 'INCR', clave );
	if ( n === 1 ) await redis( 'EXPIRE', clave, segundos );
	return n > tope;

}

module.exports = async ( req, res ) => {

	res.setHeader( 'Cache-Control', 'no-store' );
	if ( req.method !== 'GET' && req.method !== 'POST' ) return res.status( 405 ).json( { error: 'metodo' } );

	const quien = huella( String( req.headers[ 'x-forwarded-for' ] ?? '' ).split( ',' )[ 0 ] ).toString( 'hex' ).slice( 0, 16 );

	try {

		if ( req.method === 'POST' ) {

			const origen = req.headers.origin;
			if ( ! origen || new URL( origen ).host !== req.headers.host ) return res.status( 403 ).json( { error: 'origen' } );

			const { usuario, herramienta } = req.body ?? {};
			if ( ! CODIGO.test( usuario ) || ! HERRAMIENTAS.includes( herramienta ) ) return res.status( 400 ).json( { error: 'datos' } );
			if ( await excedido( `uso:de:${ quien }`, POR_HORA, 3600 ) ) return res.status( 429 ).json( { error: 'limite' } );

			const conocido = await redis( 'ZSCORE', USUARIOS, usuario ) !== null;
			if ( ! conocido && await redis( 'ZCARD', USUARIOS ) >= MAXIMO ) return res.status( 429 ).json( { error: 'limite' } );

			await redis( 'HINCRBY', `uso:${ usuario }`, herramienta, 1 );
			await redis( 'HSETNX', `uso:${ usuario }`, 'desde', new Date().toISOString() );
			await redis( 'ZADD', USUARIOS, Date.now(), usuario );
			return res.status( 200 ).json( { ok: true } );

		}

		const clave = process.env.REPORTES_CLAVE;
		if ( ! clave ) return res.status( 503 ).json( { error: 'sin-clave' } );
		if ( ! timingSafeEqual( huella( req.headers[ 'x-clave' ] ?? '' ), huella( clave ) ) ) {

			const bloqueado = await excedido( `reportes:fallos:${ quien }`, 10, 3600 );
			return res.status( bloqueado ? 429 : 401 ).json( { error: 'clave' } );

		}

		// los 100 con actividad más reciente, cada uno con sus contadores
		const lista = await redis( 'ZRANGE', USUARIOS, 0, 99, 'REV', 'WITHSCORES' );
		const usuarios = [];
		for ( let i = 0; i < lista.length; i += 2 ) usuarios.push( { usuario: lista[ i ], ultimo: Number( lista[ i + 1 ] ) } );

		await Promise.all( usuarios.map( async ( u ) => {

			const campos = await redis( 'HGETALL', `uso:${ u.usuario }` );
			u.usos = {};
			for ( let i = 0; i < campos.length; i += 2 ) {
				if ( campos[ i ] === 'desde' ) u.desde = campos[ i + 1 ];
				else u.usos[ campos[ i ] ] = Number( campos[ i + 1 ] );
			}

		} ) );

		return res.status( 200 ).json( { usuarios, total: await redis( 'ZCARD', USUARIOS ) } );

	} catch ( e ) {

		console.error( e.message );
		return res.status( 502 ).json( { error: 'base' } );

	}

};
