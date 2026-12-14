// Buscador de panic full. Resumen propio de fuentes públicas (iFixit); son pistas, no un diagnóstico.

import { contar } from './contador.js';
import { modelos } from './guia.js';

// modelos con tabla de códigos "sensor array", y el identificador que trae el archivo .ips
const serieDe = {
	'iPhone 13': 'iPhone 13 / 13 Pro / Pro Max', 'iPhone 13 Pro': 'iPhone 13 / 13 Pro / Pro Max', 'iPhone 13 Pro Max': 'iPhone 13 / 13 Pro / Pro Max',
	'iPhone 13 mini': 'iPhone 13 mini',
	'iPhone 14': 'iPhone 14 / 14 Plus', 'iPhone 14 Plus': 'iPhone 14 / 14 Plus',
	'iPhone 14 Pro': 'iPhone 14 Pro / Pro Max', 'iPhone 14 Pro Max': 'iPhone 14 Pro / Pro Max',
	'iPhone 15': 'iPhone 15 / 15 Plus', 'iPhone 15 Plus': 'iPhone 15 / 15 Plus',
	'iPhone 15 Pro': 'iPhone 15 Pro / Pro Max', 'iPhone 15 Pro Max': 'iPhone 15 Pro / Pro Max',
	'iPhone 16 Pro': 'iPhone 16 Pro / Pro Max', 'iPhone 16 Pro Max': 'iPhone 16 Pro / Pro Max',
};
const identificadores = {
	'iPhone14,4': 'iPhone 13 mini', 'iPhone14,5': 'iPhone 13', 'iPhone14,2': 'iPhone 13 Pro', 'iPhone14,3': 'iPhone 13 Pro Max',
	'iPhone14,7': 'iPhone 14', 'iPhone14,8': 'iPhone 14 Plus', 'iPhone15,2': 'iPhone 14 Pro', 'iPhone15,3': 'iPhone 14 Pro Max',
	'iPhone15,4': 'iPhone 15', 'iPhone15,5': 'iPhone 15 Plus', 'iPhone16,1': 'iPhone 15 Pro', 'iPhone16,2': 'iPhone 15 Pro Max',
	'iPhone17,1': 'iPhone 16 Pro', 'iPhone17,2': 'iPhone 16 Pro Max',
};

// del .ips interesa el texto del panic, antes de la lista de procesos y módulos
function leerIps( contenido ) {

	const crudo = contenido.match( /"panicString"\s*:\s*"((?:\\.|[^"\\])*)"/ )?.[ 1 ];
	let texto = contenido;
	try { if ( crudo ) texto = JSON.parse( `"${ crudo }"` ); } catch {}
	return {
		texto: texto.split( /Debugger message:|Backtrace|loaded kexts|Kernel Extensions/i )[ 0 ],
		anterior: Number( contenido.match( /"product"\s*:\s*"iPhone(\d+),/ )?.[ 1 ] ?? 99 ) < 12,
		modelo: identificadores[ contenido.match( /"product"\s*:\s*"(iPhone\d+,\d+)"/ )?.[ 1 ] ],
	};

}

// claves: textos que aparecen en el log
const mensajes = [
	{ claves: [ 'Missing sensor' ], titulo: 'Falta un sensor (thermalmonitord)', sospecha: 'La pieza donde está el sensor nombrado en la línea. Suele reiniciar a los 3 minutos.', revisar: 'Buscá abajo el nombre del sensor y revisá su flex y conector.' },
	{ claves: [ 'PRS0' ], titulo: 'Sensor PRS0 (barómetro)', sospecha: 'Flex del puerto de carga o su conector en la placa.', revisar: 'Conector y flex de carga.' },
	{ claves: [ 'TG0B', 'TG0V' ], titulo: 'Sensores TG0B / TG0V (batería)', sospecha: 'Batería o su conector. En 11 Pro y Pro Max también el flex de carga o el circuito de carga.', revisar: 'Conector de batería y una batería que sepas que funciona.' },
	{ claves: [ 'Mic1', 'Mic2' ], titulo: 'Sensores Mic1 / Mic2', sospecha: 'Las fuentes no coinciden: flex del botón de encendido, flex del flash o flex de carga.', revisar: 'Probá de a un flex y confirmá según el modelo.' },
	{ claves: [ 'no successful checkins', 'userspace watchdog' ], titulo: 'Un proceso dejó de responder (watchdog)', sospecha: 'Casi siempre es software (backboardd, SpringBoard, wakeboardd, logd, wifid).', revisar: 'Respaldá, actualizá o restaurá. Si sigue después de restaurar, revisá hardware.' },
	{ claves: [ 'i2c' ], titulo: 'Error de bus I2C', sospecha: 'Un componente del bus nombrado en la línea.', revisar: 'Identificá bus y dirección en el esquema de tu modelo.' },
	{ claves: [ 'AOP NMI POWER', 'AOP PANIC' ], titulo: 'AOP (procesador siempre activo)', sospecha: 'Flex del botón de encendido o conjunto de cámara frontal.', revisar: 'Desconectá de a uno y probá.' },
	{ claves: [ 'Bosch', 'K2' ], titulo: 'Falla del canal de control Bosch / K2', sospecha: 'Flex del puerto de carga. Puede aparecer al usar el audio.', revisar: 'Buscá humedad y probá otro flex.' },
	{ claves: [ 'ANS2', 'nvme' ], titulo: 'ANS2 / NVMe (almacenamiento)', sospecha: 'Memoria NAND o sus líneas.', revisar: 'Respaldá antes de tocar nada. Requiere microsoldadura y programador.' },
	{ claves: [ 'AppleSocHot', 'Hot Hot Hot' ], titulo: 'AppleSocHot', sospecha: 'Falla de placa entre el PMU y la CPU, o calentamiento real.', revisar: 'Revisá zonas reparadas antes, sobre todo Wi-Fi y audio.' },
	{ claves: [ 'SEP ROM', 'SEP' ], titulo: 'SEP (Secure Enclave)', sospecha: 'Chip SEP ROM o su comunicación con la CPU.', revisar: 'Riesgo de pérdida de datos: no cambies componentes sin saber las consecuencias.' },
	{ claves: [ 'SMC PANIC', 'ASSERTION FAILED', 'sensor array' ], titulo: 'SMC Panic (iPhone 13 en adelante)', sospecha: 'Un sensor no responde. El número "sensor array" indica cuál.', revisar: 'Elegí el modelo y buscá el número.' },
	{ claves: [ 'Undefined Kernel Instruction', 'undefined instruction' ], titulo: 'Instrucción de kernel no definida', sospecha: 'Normalmente software. Si persiste, RAM o NAND.', revisar: 'Actualizá o restaurá primero.' },
];

// códigos "sensor array" por serie
const series = {
	'iPhone 13 / 13 Pro / Pro Max': { 0x800: 'Puerto de carga', 0x1000: 'Sensores frontales', 0x4000: 'Batería' },
	'iPhone 13 mini': { 0x400: 'Giroscopio (placa inferior)', 0x800: 'Puerto de carga', 0x1000: 'Sensores frontales', 0x4000: 'Batería' },
	'iPhone 14 / 14 Plus': { 0x100000: 'Puerto de carga', 0x200000: 'Sensores frontales', 0x400000: 'Bobina de carga inalámbrica', 0x500000: 'Batería (dato dudoso: también equivale a carga + bobina)' },
	'iPhone 14 Pro / Pro Max': { 0x41: 'Batería', 0x20000: 'Giroscopio', 0x40000: 'Puerto de carga', 0x80000: 'Sensores frontales', 0x100000: 'Flex del botón de encendido' },
	'iPhone 15 / 15 Plus': { 0xa1: 'Batería', 0x80000: 'Puerto de carga', 0x100000: 'Sensores frontales', 0x200000: 'Bobina de carga inalámbrica' },
	'iPhone 15 Pro / Pro Max': { 0xa1: 'Batería', 0x300000: 'Puerto de carga (otra fuente indica 0x100000)', 0x400000: 'Bobina de carga inalámbrica' },
	'iPhone 16 Pro / Pro Max': { 0x300000: 'Puerto de carga' },
};

const hex = ( n ) => '0x' + n.toString( 16 );

// un valor puede sumar varios sensores (máscara de bits)
function decodificar( valor, tabla ) {

	if ( tabla[ valor ] ) return [[ valor, tabla[ valor ] ]];
	const partes = [];
	let resto = valor;

	for ( const codigo of Object.keys( tabla ).map( Number ).sort( ( a, b ) => b - a ) ) {

		if ( ( resto & codigo ) === codigo ) {

			partes.push( [ codigo, tabla[ codigo ] ] );
			resto &= ~codigo;

		}

	}

	if ( resto ) partes.push( [ resto, 'Sin dato en las fuentes' ] );
	return partes;

}

function numero( texto ) {

	const enLog = texto.match( /sensor array\W*(0x[0-9a-f]+|\d+)/i )?.[ 1 ];
	const t = enLog ?? texto.trim();
	const n = /^0x[0-9a-f]+$|^\d+$/i.test( t ) ? Number( t ) : 0;
	return n > 0 && n <= 0x7fffffff ? n : 0;

}

export function montarPanic( raiz ) {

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

	const archivo = crear( 'input' );
	archivo.type = 'file';
	archivo.accept = '.ips,.txt';
	const menu = crear( 'select' );
	menu.append( new Option( 'Eleg\u00ed un modelo', '' ), ...modelos.filter( ( m ) => ! /Air/.test( m ) ).map( ( m ) => new Option( m, m ) ) );
	const codigo = crear( 'input' );
	codigo.type = 'search';
	codigo.placeholder = 'Ej.: 0x1800, PRS0, ANS2';

	const porArchivo = crear( 'div', '', 'filtros' );
	porArchivo.append( campo( 'Archivo panic-full (.ips)', archivo ) );
	const porModelo = crear( 'div', '', 'filtros una' );
	porModelo.append( campo( 'Modelo', menu ), campo( 'C\u00f3digo que quer\u00e9s buscar', codigo ) );

	const opciones = crear( 'div', '', 'caras' );
	const botones = [ 'Subir archivo .ips', 'Buscar por modelo' ].map( ( nombre ) => {

		const e = crear( 'button', nombre, 'cara' );
		e.type = 'button';
		return e;

	} );
	opciones.append( ...botones );
	const accion = crear( 'button', 'Buscar', 'accion' );
	accion.type = 'button';
	const resultados = crear( 'div' );
	resultados.setAttribute( 'role', 'status' );
	let conArchivo = false;

	function elegir( esArchivo ) {

		conArchivo = esArchivo;
		botones.forEach( ( e, i ) => e.setAttribute( 'aria-pressed', ( i === 0 ) === esArchivo ) );
		porArchivo.hidden = ! esArchivo;
		porModelo.hidden = esArchivo;
		resultados.replaceChildren();

	}

	const tarjeta = ( titulo, ...lineas ) => {

		const t = crear( 'div', '', 'resultado' );
		t.append( crear( 'h3', titulo ), ...lineas.map( ( l ) => crear( 'p', l ) ) );
		return t;

	};

	const aviso = ( texto ) => resultados.replaceChildren( crear( 'p', texto, 'sub' ) );

	// muestra lo encontrado para un texto (escrito a mano o sacado del archivo)
	function mostrar( original, modelo, deArchivo ) {

		const texto = original.trim().toLowerCase();
		const valor = numero( original );
		const serie = serieDe[ modelo ];
		resultados.replaceChildren();

		if ( deArchivo ) resultados.append( tarjeta( modelo ?? 'Modelo no identificado', original.trim().slice( 0, 300 ) ) );

		if ( valor ) {

			resultados.append( serie
				? tarjeta( `Sensor array ${ hex( valor ) } (${ valor }) \u00b7 ${ modelo }`,
					...decodificar( valor, series[ serie ] ).map( ( [ c, parte ] ) => `${ hex( c ) }: ${ parte }` ) )
				: tarjeta( `Sensor array ${ hex( valor ) } (${ valor })`, `Todav\u00eda no hay informaci\u00f3n cargada de este c\u00f3digo para ${ modelo ?? 'este modelo' }.` ) );

		}

		const palabra = ( clave ) => new RegExp( `\\b${ clave.toLowerCase() }\\d*\\b` ).test( texto );
		const hallados = mensajes.filter( ( m ) => m.claves.some( palabra )
			|| ( ! deArchivo && [ ...m.claves, m.titulo ].join( ' ' ).toLowerCase().includes( texto ) ) );

		resultados.append( ...hallados.map( ( m ) => tarjeta( m.titulo, `En el log: ${ m.claves.join( ', ' ) }`, `Sospecha: ${ m.sospecha }`, `Qu\u00e9 hacer: ${ m.revisar }` ) ) );
		if ( ! valor && ! hallados.length ) resultados.append( crear( 'p', 'Sin resultados para esa b\u00fasqueda.', 'sub' ) );

	}

	async function buscar() {

		if ( conArchivo ) {

			const elegido = archivo.files[ 0 ];
			if ( ! elegido ) return aviso( 'Primero eleg\u00ed un archivo .ips.' );
			if ( elegido.size > 5e6 ) return aviso( 'El archivo es demasiado grande para ser un panic-full.' );
			const { texto, modelo, anterior } = leerIps( await elegido.text() );
			if ( anterior ) return aviso( 'Aceptamos panic full desde el iPhone 11 en adelante.' );
			mostrar( texto, modelo, true );
			contar( 'panic', `${ elegido.name } ${ elegido.size }` );

		} else {

			if ( ! menu.value ) return aviso( 'Primero eleg\u00ed un modelo.' );
			if ( ! codigo.value.trim() ) return aviso( 'Escrib\u00ed el c\u00f3digo que quer\u00e9s buscar.' );
			mostrar( codigo.value, menu.value, false );
			contar( 'panic', `${ codigo.value.trim().toLowerCase() } ${ menu.value }` );

		}

	}

	botones[ 0 ].onclick = () => elegir( true );
	botones[ 1 ].onclick = () => elegir( false );
	accion.onclick = buscar;
	codigo.onkeydown = ( e ) => { if ( e.key === 'Enter' ) buscar(); };
	archivo.onchange = menu.onchange = codigo.oninput = () => resultados.replaceChildren();

	const pie = crear( 'div', '', 'ficha' );
	pie.append( crear( 'p', 'El log está en Ajustes > Privacidad y seguridad > Análisis y mejoras > Datos de análisis, en los archivos "panic-full". El archivo y lo que escribas acá no salen de tu navegador.', 'sub' ),
		crear( 'p', 'Son pistas de fuentes comunitarias, no datos de Apple. Aceptamos panic full desde el iPhone 11 en adelante; la base de datos se va a ir ampliando.', 'sub' ) );

	raiz.replaceChildren( opciones, porArchivo, porModelo, accion, resultados, pie );
	elegir( false );

}
