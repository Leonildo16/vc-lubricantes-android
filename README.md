# VC Taller 2.1

La interfaz usa el azul del logo `#081219`, crema `#faf9e5`, azul `#117dbb` y acentos rojo naranja `#ed3d14`. Los tonos derivados permiten leer formularios, estados y botones en modo día y noche. La tarjeta usa la misma identidad visual.

## Subir los archivos a GitHub

1. Descomprime `VC-Taller-GitHub-2.1.zip` en una carpeta.
2. Crea un repositorio de GitHub y elige **Add file → Upload files**.
3. Sube el contenido descomprimido. En la raíz deben quedar `app/`, `.github/`, `herramientas/`, `build.gradle.kts` y `settings.gradle.kts`. Comprueba que se incluyó la carpeta `.github`.
4. Guarda con **Commit changes**. El flujo se inicia al subir a `main` o `master`. También puedes abrir **Actions → Compilar VC Taller → Run workflow**.
5. Cuando termine, abre la ejecución y descarga **Artifacts → VC-Taller**. Incluye el APK y la página portátil.

Con la configuración inicial, GitHub produce **VC Taller Preview**, una app de prueba con almacenamiento propio. Para actualizar la versión VC Taller instalada y conservar sus datos, instala el APK 2.1 firmado que acompaña a esta entrega.

Para generar actualizaciones de producción en GitHub, configura los secretos del repositorio `VC_KEYSTORE_BASE64` (clave PKCS12 codificada en base64), `VC_KEYSTORE_PASSWORD`, `VC_KEY_ALIAS` y `VC_KEY_PASSWORD`. Usa la misma clave de firma que el APK entregado. El flujo detecta estos secretos, compila la versión de producción firmada y elimina su archivo temporal de clave al terminar. Los secretos se introducen desde **Settings → Secrets and variables → Actions**.

## Llevar el historial al celular

1. En VC Lubricantes, abre el historial y toca **Exportar en Excel**. Conserva el archivo `.xlsx`.
2. Instala **VC-Taller-2.1.apk** en Android 10 o posterior. Aparecerá como **VC Taller**, junto a la aplicación anterior.
3. En VC Taller, abre **☰ → Importar Excel** y elige el archivo en Descargas. Revisa los conteos y toca **Agregar visitas**.
4. Busca una placa conocida en **Historial** y compara fecha, kilometraje y aceite. Los campos nuevos se pueden completar con **Editar**. Repetir una importación del mismo archivo conserva las visitas ya registradas.

El importador reconoce los encabezados de las versiones de 11 y 17 columnas y los de VC Taller. El Excel anterior conserva los datos que contenía. La nueva versión exporta una fila por trabajo y agrupa los trabajos de la misma visita al importarlos. Un archivo con estructura incorrecta muestra un error antes de escribir datos.

## Atender un vehículo

Desde **Registrar servicio**, ingresa la placa y el kilometraje observado. Una placa conocida recupera la ficha del cliente y ofrece **Repetir último servicio**. Para una visita con motor y caja, usa **Añadir otro servicio** y elige caja manual o automática.

Al tocar **Registrar y crear tarjeta**, la app guarda los trabajos y los cobros juntos y genera el PNG de la visita. El historial permite volver a abrir la tarjeta, descargarla, compartirla, imprimirla como PDF o editar el registro. El QR abre el historial en un Android con VC Taller instalado y los registros de esa placa cargados. En **Mi taller** se configuran el teléfono, la dirección y el mapa que acompañan a la tarjeta.

Los estados son estimaciones. Con dos o más días de lecturas del odómetro, la app usa el recorrido observado por día de ese vehículo. Mientras solo hay una lectura, utiliza 200 km/día. Los ciclos de motor parten de las referencias de taller de 5 000, 7 500 y 10 000 km. El uso severo aplica inicialmente el 75 % del intervalo, ajustable en **Mi taller**. Para cajas y otros trabajos se ingresa el intervalo o fecha según el manual del vehículo. Una marca de fluido por sí sola no determina la compatibilidad.

## Operar el taller

- **Caja** muestra ventas, cobros efectivos por fecha y medio de pago, saldos fiados, productividad y reporte del mes seleccionado. Un abono posterior se cuenta el día de cobro.
- **Historial** permite filtrar por estado, buscar por placa y abrir WhatsApp con un mensaje preparado. El envío lo decide quien atiende.
- **Catálogo** permite ajustar productos y precios. Para controlar existencias activa la opción en **Mi taller** e ingresa el conteo y la alerta de cada producto. Crea una ficha distinta para cada presentación y grado que controles. El registro usa el producto elegido y el número de unidades. Los tres filtros genéricos también contabilizan las casillas marcadas en el trabajo de motor.
- **Guardar respaldo JSON** incluye visitas, pagos, catálogo, existencias y ajustes. El panel muestra un recordatorio al abrirlo si han pasado siete días desde el último respaldo. **Restaurar respaldo JSON** presenta el conteo antes de reemplazar el conjunto de datos.
- **VC-Taller-PC.html** abre directamente en un navegador actual. El teléfono y la PC guardan historiales independientes. Usa Excel para combinar visitas o JSON para trasladar una copia completa. El motor de datos utiliza IndexedDB y dispone de almacenamiento local alternativo.

## Catálogo de transmisiones

Las fichas del catálogo se pueden consultar desde el producto. Se contrastaron nombres y especificaciones con [Kixx](https://kixxmexico.com/es/transmision-eje/), [Mobil](https://www.mobil.com/en-kz/passenger-vehicle-lube/pds/gl-xx-mobil-atf-3309), [Castrol](https://www.castrol.com/es_es/spain/home/products/our-brands/automotive/castrol-transmax.html), [Hyundai XTeer](https://www.hyundaixteer.com/en/product/lineup/detail/P0068), [Toyota](https://www.toyota.lk/spare-parts/toyota-genuine-motor-oil/) y [Piston Lubes](https://pistonlubricants.com/media/piston-lubes-new-cataloge-copy.pdf#page=8). El catálogo documenta productos del fabricante. La disponibilidad de cada presentación en Perú depende del proveedor.

## Proyecto editable

La página se encuentra en `app/src/main/assets/`. Android carga los recursos locales mediante WebViewAssetLoader. La actividad Java implementa el selector de archivos de Android, el guardado en Descargas, la impresión y el uso compartido.

Compila con Gradle 8.9, JDK 17 o 21, plataforma Android 35 y Build Tools 35.0.0 mediante `gradle :app:assembleRelease`. El resultado de Gradle requiere firma para instalarse. Las actualizaciones del APK entregado deben usar el mismo identificador `com.vclubricantes.taller` y la misma clave. La clave de esta instalación está protegida en el perfil de Leonardo, en `.android/vc-taller-signing/`. Mantén esa carpeta privada y conserva una copia segura de la clave y de su contraseña accesible al titular. El ZIP del proyecto contiene únicamente el código y los recursos.

La página portátil se reconstruye con `node herramientas/pagina-portatil.cjs`. La versión web de varios archivos tiene manifiesto y caché para funcionar sin conexión cuando se sirve desde HTTPS o localhost. Las pruebas de flujo se ejecutan con `node pruebas/flujo.cjs ruta/al/registro.xlsx` y requieren Playwright y Chromium.

