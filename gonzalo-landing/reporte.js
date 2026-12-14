// Reporte de errores y pedidos de modelos: texto y, si quiere, una captura.
// Se guardan con api/reportes.js y se leen en reportes.html.

export function montarReporte( raiz ) {

	const crear = ( etiqueta, texto = '', clase = '' ) => {

		const e = document.createElement( etiqueta );
		e.textContent = texto;
		e.className = clase;
		return e;

	};

	const campo = ( etiqueta, control ) => {

		const l = crear( 'label', etiqueta, 'campo' );
		l.append( control );
		return l;

	};

	const mensaje = crear( 'textarea' );
	mensaje.rows = 5;
	mensaje.maxLength = 1000;
	mensaje.placeholder = 'Ej.: en iPhone 12, Botón Power, el valor no coincide…';
	const archivo = crear( 'input' );
	archivo.type = 'file';
	archivo.accept = 'image/*';
	const vista = crear( 'img', '', 'captura' );
	vista.alt = 'Captura elegida';
	vista.hidden = true;
	const enviar = crear( 'button', 'Enviar', 'accion' );
	enviar.type = 'button';
	const aviso = crear( 'p', '', 'sub' );
	aviso.setAttribute( 'role', 'status' );

	archivo.onchange = () => {

		const elegido = archivo.files[ 0 ];
		URL.revokeObjectURL( vista.src );
		vista.hidden = ! elegido;
		if ( elegido ) vista.src = URL.createObjectURL( elegido );
		aviso.textContent = '';

	};

	// la captura se achica y se pasa a JPG para que ocupe poco
	const achicar = () => {

		let lado = 1400, dato = '';
		do {

			const escala = Math.min( 1, lado / Math.max( vista.naturalWidth, vista.naturalHeight ) );
			const lienzo = document.createElement( 'canvas' );
			lienzo.width = Math.round( vista.naturalWidth * escala );
			lienzo.height = Math.round( vista.naturalHeight * escala );
			const dibujo = lienzo.getContext( '2d' );
			dibujo.fillStyle = '#fff';
			dibujo.fillRect( 0, 0, lienzo.width, lienzo.height );
			dibujo.drawImage( vista, 0, 0, lienzo.width, lienzo.height );
			dato = lienzo.toDataURL( 'image/jpeg', 0.7 );
			lado *= 0.8;

		} while ( dato.length > 400000 );
		return dato;

	};

	enviar.onclick = async () => {

		const texto = mensaje.value.trim();
		if ( ! texto ) return void ( aviso.textContent = 'Primero escrib\u00ed qu\u00e9 pas\u00f3 o qu\u00e9 modelo necesit\u00e1s.' );
		if ( ! vista.hidden && ! vista.naturalWidth ) return void ( aviso.textContent = 'No se pudo leer la imagen. Prob\u00e1 con otra captura.' );

		enviar.disabled = true;
		aviso.textContent = 'Enviando\u2026';
		let estado = 0;
		try {

			const r = await fetch( '/api/reportes', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify( { texto, imagen: vista.hidden ? '' : achicar() } ),
			} );
			estado = r.status;

		} catch {}
		enviar.disabled = false;

		if ( estado === 200 ) {

			mensaje.value = archivo.value = '';
			vista.hidden = true;
			aviso.textContent = '\u00a1Gracias! Tu reporte fue enviado.';

		} else aviso.textContent = estado === 429 ? 'Llegaste al l\u00edmite de env\u00edos. Prob\u00e1 m\u00e1s tarde.'
			: 'No se pudo enviar. Prob\u00e1 de nuevo en un rato.';

	};

	raiz.replaceChildren( campo( 'Qué pasó o qué modelo necesitás', mensaje ), campo( 'Captura de pantalla (opcional)', archivo ), vista, enviar, aviso );

}
