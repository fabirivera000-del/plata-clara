# Plata Clara

Demo financiera para Colombia, disponible como sitio web adaptable e instalable en iPhone como app web progresiva (PWA). La [demo pública](https://plata-clara-demo.onrender.com/) empieza sin presupuestos ni movimientos precargados: cada persona introduce sus propios datos.

## Probar en este equipo

Requiere Node.js 20 o superior. Abre esta carpeta en una terminal y ejecuta `npm start`. Luego visita `http://localhost:4173`.

Para ejecutar las pruebas automatizadas: `npm test`.

## Publicar para que cualquiera la pruebe

El servidor ya está publicado en Render: escucha en `0.0.0.0`, usa el puerto que asigna el alojamiento y ofrece la ruta de salud `/healthz`. El servicio lee el código desde el repositorio público. Los cambios requieren un despliegue manual desde Render.

La demo funciona sin clave de IA: ofrece recomendaciones de ejemplo, indicadas como tales. Para activar respuestas reales de OpenAI, configura `OPENAI_API_KEY` como variable secreta del servicio. La API de OpenAI se factura por separado de ChatGPT; mantén un límite de gasto y supervisa el uso antes de habilitarla para visitantes.

## Instalar en iPhone

Cuando el sitio esté publicado con HTTPS, ábrelo en Safari, toca **Compartir** y elige **Añadir a pantalla de inicio**. Cada visitante usa sus propios perfiles y datos en el almacenamiento local de su navegador. La demo no crea cuentas, no sincroniza entre dispositivos ni accede a bancos.

## Alcance de la demostración

Incluye presupuesto por prioridad, clasificación inicial de gastos, metas, varios perfiles, modo oscuro y alternativas orientativas. Las cifras de precios son ejemplos y no cotizaciones actuales. La demo no mueve dinero ni recomienda fondos específicos.
