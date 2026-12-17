// Me gusta del Blog del técnico: cualquiera lee (GET) y cualquiera puede sumar o sacar el suyo (POST).
// Sin cuentas: cada navegador tiene un número al azar; acá solo se guarda su huella, así no se puede dar dos Me gusta a la misma entrada.

const { createHash } = require( 'crypto' );

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CUENTAS = 'blog:megusta';

const huella = ( t ) => createHash( 'sha256' ).update( String( t ) ).digest( 'hex' );

async function redis( ...comando ) {

	const r = await fetch( process.env.KV_REST_API_URL, {
		method: 'POST',
		headers: { Authorization: `Bearer ${ process.env.KV_REST_API_TOKEN }` },
		body: JSON.stringify( comando ),
	} );
	if ( ! r.ok ) throw new Error( `redis ${ r.status }` );
	return ( await r.json() ).result;

}

// cuántos Me gusta tiene cada entrada que existe, el total y cuáles dio esta persona
async function resumen( votante ) {

	const ids = await redis( 'HKEYS', 'blog' );
	const crudo = await redis( 'HGETALL', CUENTAS );
	const guardadas = {};
	for ( let i = 0; i < crudo.length; i += 2 ) guardadas[ crudo[ i ] ] = Math.max( 0, Number( crudo[ i + 1 ] ) || 0 );

	const cuentas = {};
	for ( const id of ids ) cuentas[ id ] = guardadas[ id ] ?? 0;
	const mios = votante
		? ( await Promise.all( ids.filter( ( id ) => cuentas[ id ] > 0 ).map( async ( id ) => ( await redis( 'SISMEMBER', `blog:mg:${ id }`, votante ) ) ? id : null ) ) ).filter( Boolean )
		: [];
	return { cuentas, total: Object.values( cuentas ).reduce( ( a, b ) => a + b, 0 ), mios };

}

module.exports = async ( req, res ) => {

	res.setHeader( 'Cache-Control', 'no-store' );
	if ( ! [ 'GET', 'POST' ].includes( req.method ) ) return res.status( 405 ).json( { error: 'metodo' } );

	try {

		if ( req.method === 'GET' ) {

			const v = req.headers[ 'x-votante' ];
			return res.status( 200 ).json( await resumen( ID.test( v ) ? huella( v ).slice( 0, 32 ) : null ) );

		}

		const origen = req.headers.origin;
		if ( ! origen || new URL( origen ).host !== req.headers.host ) return res.status( 403 ).json( { error: 'origen' } );

		const { id, votante } = req.body ?? {};
		if ( ! ID.test( id ) || ! ID.test( votante ) ) return res.status( 400 ).json( { error: 'datos' } );

		// tope por conexión para que nadie infle los números
		const quien = huella( String( req.headers[ 'x-forwarded-for' ] ?? '' ).split( ',' )[ 0 ] ).slice( 0, 16 );
		const usos = await redis( 'INCR', `blog:mgtope:${ quien }` );
		if ( usos === 1 ) await redis( 'EXPIRE', `blog:mgtope:${ quien }`, 3600 );
		if ( usos > 60 ) return res.status( 429 ).json( { error: 'tope' } );

		if ( ! await redis( 'HGET', 'blog', id ) ) return res.status( 404 ).json( { error: 'entrada' } );

		const yo = huella( votante ).slice( 0, 32 );
		const nuevo = await redis( 'SADD', `blog:mg:${ id }`, yo ) === 1;
		if ( ! nuevo ) await redis( 'SREM', `blog:mg:${ id }`, yo );
		await redis( 'HINCRBY', CUENTAS, id, nuevo ? 1 : - 1 );
		return res.status( 200 ).json( { ...await resumen( yo ), meGusta: nuevo } );

	} catch ( e ) {

		console.error( e.message );
		return res.status( 502 ).json( { error: 'base' } );

	}

};
