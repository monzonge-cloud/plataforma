// Contador compartido de consultas. Guarda un solo número en Upstash Redis.
// GET lo lee y POST le suma 1. Las claves las pone Vercel en el servidor: nunca llegan al navegador.

const CLAVE = 'consultas:total';
const INICIAL = 17; // el contador arranca en este número

module.exports = async ( req, res ) => {

	res.setHeader( 'Cache-Control', 'no-store' );
	if ( req.method !== 'GET' && req.method !== 'POST' ) return res.status( 405 ).json( { error: 'metodo' } );

	// solo suman los clics hechos desde la propia página
	const origen = req.headers.origin;
	if ( req.method === 'POST' && ( ! origen || new URL( origen ).host !== req.headers.host ) ) return res.status( 403 ).json( { error: 'origen' } );

	try {

		const comando = req.method === 'POST' ? 'incr' : 'get';
		const r = await fetch( `${ process.env.KV_REST_API_URL }/${ comando }/${ CLAVE }`, {
			headers: { Authorization: `Bearer ${ process.env.KV_REST_API_TOKEN }` },
		} );
		if ( ! r.ok ) throw new Error( `redis ${ r.status }` );
		const { result } = await r.json();
		return res.status( 200 ).json( { total: INICIAL + ( Number( result ) || 0 ) } );

	} catch ( e ) {

		console.error( e.message );
		return res.status( 502 ).json( { error: 'base' } );

	}

};
