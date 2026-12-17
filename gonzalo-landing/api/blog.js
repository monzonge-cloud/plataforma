// Blog del técnico: cualquiera lee (GET); solo con la clave privada se publica (POST) y se borra (DELETE).
// Usa la misma REPORTES_CLAVE que los reportes. Las fotos se guardan aparte de la entrada, una por clave.

const { createHash, timingSafeEqual, randomUUID } = require( 'crypto' );

const ENTRADAS = 'blog';
const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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

const texto = ( t, max ) => typeof t === 'string' ? t.trim().slice( 0, max ) : '';
const fotosDe = ( entrada ) => entrada.pasos.flatMap( ( p ) => p.fotos );
const leer = async ( id ) => JSON.parse( ( ID.test( id ) && await redis( 'HGET', ENTRADAS, id ) ) || 'null' );

module.exports = async ( req, res ) => {

	res.setHeader( 'Cache-Control', 'no-store' );
	if ( ! [ 'GET', 'POST', 'DELETE' ].includes( req.method ) ) return res.status( 405 ).json( { error: 'metodo' } );

	try {

		if ( req.method === 'GET' ) {

			const { foto, id } = req.query ?? {};

			if ( foto ) {

				const dato = ID.test( foto ) && await redis( 'GET', `blog:foto:${ foto }` );
				if ( ! dato ) return res.status( 404 ).json( { error: 'foto' } );
				res.setHeader( 'Content-Type', 'image/jpeg' );
				res.setHeader( 'X-Content-Type-Options', 'nosniff' );
				res.setHeader( 'Cache-Control', 'public, max-age=86400, s-maxage=86400' );
				return res.status( 200 ).end( Buffer.from( dato.slice( dato.indexOf( ',' ) + 1 ), 'base64' ) );

			}

			if ( id ) {

				const entrada = await leer( id );
				return entrada ? res.status( 200 ).json( { entrada } ) : res.status( 404 ).json( { error: 'entrada' } );

			}

			const entradas = ( await redis( 'HVALS', ENTRADAS ) ).map( ( f ) => JSON.parse( f ) )
				.sort( ( a, b ) => b.fecha.localeCompare( a.fecha ) )
				.map( ( e ) => ( { id: e.id, fecha: e.fecha, titulo: e.titulo, modelo: e.modelo, falla: e.falla, portada: fotosDe( e )[ 0 ] ?? '' } ) );
			return res.status( 200 ).json( { entradas } );

		}

		// publicar y borrar: mismo origen y con la clave
		const origen = req.headers.origin;
		if ( ! origen || new URL( origen ).host !== req.headers.host ) return res.status( 403 ).json( { error: 'origen' } );
		const clave = process.env.REPORTES_CLAVE;
		if ( ! clave ) return res.status( 503 ).json( { error: 'sin-clave' } );
		if ( ! timingSafeEqual( huella( req.headers[ 'x-clave' ] ?? '' ), huella( clave ) ) ) {

			const quien = huella( String( req.headers[ 'x-forwarded-for' ] ?? '' ).split( ',' )[ 0 ] ).toString( 'hex' ).slice( 0, 16 );
			const fallos = await redis( 'INCR', `blog:fallos:${ quien }` );
			if ( fallos === 1 ) await redis( 'EXPIRE', `blog:fallos:${ quien }`, 3600 );
			return res.status( fallos > 10 ? 429 : 401 ).json( { error: 'clave' } );

		}

		if ( req.method === 'DELETE' ) {

			const entrada = await leer( req.body?.id );
			if ( entrada ) {

				await redis( 'HDEL', ENTRADAS, entrada.id );
				for ( const f of fotosDe( entrada ) ) await redis( 'DEL', `blog:foto:${ f }` );
				await redis( 'HDEL', 'blog:megusta', entrada.id );
				await redis( 'DEL', `blog:mg:${ entrada.id }` );

			}

			return res.status( 200 ).json( { ok: true } );

		}

		// POST con "foto": guarda una foto y devuelve su id
		const cuerpo = req.body ?? {};
		if ( cuerpo.foto !== undefined ) {

			if ( typeof cuerpo.foto !== 'string' || cuerpo.foto.length > 420000 || ! FOTO.test( cuerpo.foto ) ) return res.status( 400 ).json( { error: 'foto' } );
			const id = randomUUID();
			await redis( 'SET', `blog:foto:${ id }`, cuerpo.foto );
			return res.status( 200 ).json( { id } );

		}

		// POST de una entrada: nueva, o reemplaza la que tenga ese id
		const anterior = cuerpo.id ? await leer( cuerpo.id ) : null;
		const entrada = {
			id: anterior?.id ?? randomUUID(),
			fecha: anterior?.fecha ?? new Date().toISOString(),
			titulo: texto( cuerpo.titulo, 120 ),
			modelo: texto( cuerpo.modelo, 60 ),
			falla: texto( cuerpo.falla, 300 ),
			pasos: ( Array.isArray( cuerpo.pasos ) ? cuerpo.pasos : [] ).slice( 0, 30 )
				.map( ( p ) => ( { texto: texto( p?.texto, 3000 ), fotos: ( Array.isArray( p?.fotos ) ? p.fotos : [] ).filter( ( f ) => ID.test( f ) ).slice( 0, 6 ) } ) )
				.filter( ( p ) => p.texto || p.fotos.length ),
		};
		if ( ! entrada.titulo || ! entrada.pasos.length ) return res.status( 400 ).json( { error: 'faltan' } );

		await redis( 'HSET', ENTRADAS, entrada.id, JSON.stringify( entrada ) );
		// las fotos que se sacaron al editar ya no se usan
		const siguen = new Set( fotosDe( entrada ) );
		for ( const f of anterior ? fotosDe( anterior ) : [] ) if ( ! siguen.has( f ) ) await redis( 'DEL', `blog:foto:${ f }` );
		return res.status( 200 ).json( { id: entrada.id } );

	} catch ( e ) {

		console.error( e.message );
		return res.status( 502 ).json( { error: 'base' } );

	}

};
