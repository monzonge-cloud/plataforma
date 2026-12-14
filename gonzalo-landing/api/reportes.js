// Reportes de errores: cualquiera puede enviar (POST); solo con la clave privada se leen (GET) y borran (DELETE).
// REPORTES_CLAVE se carga en Vercel > Settings > Environment Variables. Nunca llega al navegador de los usuarios.

const { createHash, timingSafeEqual, randomUUID } = require( 'crypto' );

const LISTA = 'reportes';
const MAXIMO = 100; // se conservan los últimos
const POR_PERSONA = 5; // envíos por hora
const POR_DIA = 40; // envíos en total por día
const IMAGEN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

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

// suma un intento y avisa si ya se pasó del tope en ese período
async function excedido( clave, tope, segundos ) {

	const n = await redis( 'INCR', clave );
	if ( n === 1 ) await redis( 'EXPIRE', clave, segundos );
	return n > tope;

}

module.exports = async ( req, res ) => {

	res.setHeader( 'Cache-Control', 'no-store' );
	if ( ! [ 'GET', 'POST', 'DELETE' ].includes( req.method ) ) return res.status( 405 ).json( { error: 'metodo' } );

	const origen = req.headers.origin;
	if ( req.method !== 'GET' && ( ! origen || new URL( origen ).host !== req.headers.host ) ) return res.status( 403 ).json( { error: 'origen' } );
	const quien = huella( String( req.headers[ 'x-forwarded-for' ] ?? '' ).split( ',' )[ 0 ] ).toString( 'hex' ).slice( 0, 16 );

	try {

		if ( req.method === 'POST' ) {

			const { texto, imagen = '' } = req.body ?? {};
			const limpio = typeof texto === 'string' ? texto.trim() : '';
			if ( ! limpio || limpio.length > 1000 ) return res.status( 400 ).json( { error: 'texto' } );
			if ( imagen !== '' && ( typeof imagen !== 'string' || imagen.length > 420000 || ! IMAGEN.test( imagen ) ) ) return res.status( 400 ).json( { error: 'imagen' } );

			if ( await excedido( `reportes:de:${ quien }`, POR_PERSONA, 3600 )
				|| await excedido( 'reportes:dia', POR_DIA, 86400 ) ) return res.status( 429 ).json( { error: 'limite' } );

			await redis( 'LPUSH', LISTA, JSON.stringify( { id: randomUUID(), fecha: new Date().toISOString(), texto: limpio, imagen } ) );
			await redis( 'LTRIM', LISTA, 0, MAXIMO - 1 );
			// total histórico: no baja al borrar
			await redis( 'INCR', 'reportes:recibidos' );
			return res.status( 200 ).json( { ok: true } );

		}

		// leer y borrar: solo con la clave
		const clave = process.env.REPORTES_CLAVE;
		if ( ! clave ) return res.status( 503 ).json( { error: 'sin-clave' } );
		if ( ! timingSafeEqual( huella( req.headers[ 'x-clave' ] ?? '' ), huella( clave ) ) ) {

			const bloqueado = await excedido( `reportes:fallos:${ quien }`, 10, 3600 );
			return res.status( bloqueado ? 429 : 401 ).json( { error: 'clave' } );

		}

		// de a 20 para no superar el tamaño máximo de respuesta
		if ( req.method === 'GET' ) {

			const desde = Math.max( 0, Number( req.query?.desde ) || 0 );
			const filas = await redis( 'LRANGE', LISTA, desde, desde + 7 );
			return res.status( 200 ).json( { reportes: filas.map( ( f ) => JSON.parse( f ) ), total: await redis( 'LLEN', LISTA ), recibidos: Number( await redis( 'GET', 'reportes:recibidos' ) ) || 0 } );

		}

		const fila = ( await redis( 'LRANGE', LISTA, 0, -1 ) ).find( ( f ) => JSON.parse( f ).id === req.body?.id );
		if ( fila ) await redis( 'LREM', LISTA, 1, fila );
		return res.status( 200 ).json( { ok: true } );

	} catch ( e ) {

		console.error( e.message );
		return res.status( 502 ).json( { error: 'base' } );

	}

};
