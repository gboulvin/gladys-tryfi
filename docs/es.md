# TryFi

Collares GPS TryFi para perros: ubicación, batería, actividad, modo perdido

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **TryFi** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta TryFi (la de la app móvil). Pulse **Probar la conexión** para comprobarlos y guarde.

- **Intervalo de actualización**: frecuencia de lectura de la nube TryFi (120 s por defecto, mínimo un minuto). Gladys consulta cada minuto y la integración omite las consultas intermedias.
- **Umbral de batería baja**: el nivel (20 % por defecto) por debajo del cual salta el activador _Batería baja_.

La integración funciona a través de la nube de TryFi: TryFi no ofrece API local, así que hace falta conexión a Internet. Gladys guarda su contraseña y solo la envía a TryFi.

## Dispositivos

Lance un **descubrimiento**: cada perro con collar aparece como un dispositivo llamado _Nombre (TryFi)_. Funciones: batería, carga, modo perdido (interruptor), luz del collar (interruptor), latitud, longitud, de paseo, lugar, pasos de hoy, distancia de hoy (m) y sueño de hoy (s). Latitud y longitud son funciones separadas, útiles en una escena o en un mapa. Un valor que TryFi no informa (por ejemplo la carga en un collar V2) no se publica.

## Escenas y paneles

**Activadores**: _Modo perdido cambiado_, _Actividad cambiada_ (paseo o descanso, con el lugar) y _Batería baja_. Saltan una vez por cambio, nunca en cada lectura, y aportan el nombre del perro como variable.

**Acciones**: _Ajustar el modo perdido_, _Ajustar la luz del collar_ y _Actualizar los collares_. Una acción nunca dispara un activador, así que una escena no puede entrar en bucle.

**Panel**: añada el widget _Collar del perro_ y elija el collar en sus ajustes. Muestra en directo la batería y los pasos, además de la actividad, el lugar, la conexión y el modo perdido, con dos botones: modo perdido (con confirmación) y luz del collar.

## Límites

La posición procede del último informe del collar: se actualiza cada pocos minutos, mucho más a menudo en modo perdido. La integración no está afiliada a TryFi.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-tryfi/issues).
