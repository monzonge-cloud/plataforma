// Tema claro u oscuro. Arranca en oscuro y recuerda la elecci\u00f3n en este navegador.
( () => {
	const raiz = document.documentElement;
	const sol = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19';
	const luna = 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z';
	const leer = () => { try { return localStorage.getItem( 'tema' ); } catch { return null; } };

	raiz.dataset.tema = leer() === 'claro' ? 'claro' : 'oscuro';

	addEventListener( 'DOMContentLoaded', () => {
		const boton = document.getElementById( 'tema' );
		const pintar = () => {
			const claro = raiz.dataset.tema === 'claro';
			boton.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ claro ? luna : sol }"/></svg>`;
			boton.title = claro ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro';
			boton.setAttribute( 'aria-label', boton.title );
		};
		boton.onclick = () => {
			raiz.dataset.tema = raiz.dataset.tema === 'claro' ? 'oscuro' : 'claro';
			try { localStorage.setItem( 'tema', raiz.dataset.tema ); } catch {}
			pintar();
		};
		pintar();
	} );
} )();