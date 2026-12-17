// Me gusta del Blog del técnico: lo que comparten el panel (total en el botón) y el blog (botón de cada reparación).

const guardado = {};
function votante() {

	try {

		let v = localStorage.getItem( 'votante' );
		if ( ! v ) localStorage.setItem( 'votante', v = crypto.randomUUID() );
		return v;

	} catch {

		return guardado.v ??= crypto.randomUUID(); // sin almacenamiento: vale mientras la página siga abierta

	}

}

export const pulgar = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v11M15 5.9L14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8a2 2 0 0 1-1.9 1.4H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z"/></svg>';

export async function leerMeGusta() {

	const r = await fetch( '/api/megusta', { cache: 'no-store', headers: { 'X-Votante': votante() } } );
	if ( ! r.ok ) throw new Error( r.status );
	return r.json();

}

// suma o saca el Me gusta de esta persona; avisa al resto de la página con el nuevo total
export async function alternar( id ) {

	const r = await fetch( '/api/megusta', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify( { id, votante: votante() } ),
	} );
	if ( ! r.ok ) throw new Error( r.status );
	const datos = await r.json();
	dispatchEvent( new CustomEvent( 'megusta', { detail: datos } ) );
	return datos;

}
