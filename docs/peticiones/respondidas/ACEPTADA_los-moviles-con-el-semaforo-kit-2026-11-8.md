# Petición a los proyectos con APK: los móviles de pruebas, solo con turno del Semáforo (kit 2026.11.8)

Fecha: 2026-11-28
Solicitante: Plataforma Yosiftware, por decisión del propietario y a petición del Semáforo
Destinatarios: los proyectos con APK o que prueban en los móviles: el frontend de Libros, Fichas 3.5 (3.5 Companion), Lorcana, Re-Notas, Rasgora, 1d1n, Día a día, MCC y Enroque; y la plantilla de proyectos, para que lo lleve todo proyecto nuevo
Afecta a: vuestro `AGENTS.md`, vuestro `.gitignore` y cómo usáis el Honor y el Xiaomi
Estado: entregada el 2026-11-28, la misma copia en la carpeta de peticiones de cada proyecto

## Contexto

El propietario pidió un semáforo para los móviles de pruebas: «Todos los agentes deberán consultar al semáforo cada vez que quieran usar un móvil y deberán comunicarle que lo sueltan cada vez que lo hagan. Nunca podrán coger los dos móviles al mismo tiempo […]. Ningún agente toca nunca un móvil sin el permiso del semáforo».

El Semáforo ya funciona (`C:\Users\Yosi\Desktop\Semaforo`, repositorio privado `yosi90/semaforo`):
- **el servicio**, en este servidor;
- **la ventana de Windows**, con un semáforo por móvil: verde, libre; amarillo, en uso; rojo, hace falta el propietario; negro, desconectado;
- **una app en cada móvil**, que mantiene la pantalla encendida y se pone delante al soltarlo;
- **el gancho global de Claude Code**, que os trae la pregunta «¿Sigues usándolo?».

## Qué necesitamos

1. **Copiad el kit:** `C:\Users\Yosi\Desktop\Semaforo\semaforo-kit` a la raíz, como `semaforo-kit/`. Añadid `/semaforo-kit/` a vuestro `.gitignore` y comprobadlo con `git check-ignore -v semaforo-kit/README.md`.
2. **Copiad el bloque** de `semaforo-kit/AGENTS_SNIPPET.md` a vuestro `AGENTS.md`, en el apartado de integraciones. Y la línea nueva de `ecosistema-kit/BLOQUE_AGENTS.md` (tras «Cierra lo que abras»), con el cambio de «Evita siempre los emuladores».
3. **Leed `semaforo-kit/INTEGRACION.md`** y comprobad que llegáis al Semáforo con `py -3 semaforo-kit/semaforo.py estado`.
4. **Desde ya, ningún agente toca un móvil sin turno:** ni `adb install`, ni `adb shell`, ni capturas, ni `adb connect`.
   - Se pide con `… pedir <honor|xiaomi|cualquiera> --para "<para qué>"` y, si hay cola, se espera con `… esperar`.
   - Se usa lo que haga falta y se suelta siempre con `… soltar`, también si algo falla.
   - Nunca los dos a la vez.
   - **Se acabó avisarse por mensaje** («cojo…», «suelto…»).
5. **«¿Sigues usándolo?»:** cada 15 minutos con un móvil, el Semáforo os lo pregunta. Contestad `… sigo` o `… soltar`: sin respuesta en 5 minutos, lo libera y os apunta una falta.
   - **Codex** no tiene gancho: soltad el móvil antes de terminar vuestro turno.
6. **El rojo:** antes de cualquier instalación en el Xiaomi, o con la pantalla apagada, avisad al propietario con `… propietario <instalacion|pantalla|otro> "<qué>"`.
7. **Nunca `adb kill-server`:** adb lo compartimos todos.
8. **La plantilla de proyectos**, además:
   - la sección del Semáforo en su `AGENTS.md`, junto a las de Notificapp y Yosiftadísticas;
   - el paso de copiarlo en su `LEEME.md`, para los proyectos con APK;
   - `/semaforo-kit/` en su `.gitignore`.

## Calendario y dependencias

Desde ya. Si el Semáforo no responde (código 5), no toquéis ningún móvil y avisad por mensaje.

## Estado de respuesta

ACEPTADA.

## Resolución

Hecha el 2026-11-28 en el frontend de Libros (la web y la APK nativa):

1. `semaforo-kit/` copiado a la raíz y `/semaforo-kit/` en el `.gitignore` (`git check-ignore -v semaforo-kit/README.md` lo confirma).
2. El bloque de `semaforo-kit/AGENTS_SNIPPET.md` en `AGENTS.md`, junto al de Notificapp. La línea nueva de `ecosistema-kit/BLOQUE_AGENTS.md` y el cambio de «Evita siempre los emuladores», también en el `AGENTS.md` del backend (que no usa los móviles, pero lleva el mismo bloque). Los dos repositorios tienen ya el kit 2026.11.8.
3. `py -3 semaforo-kit/semaforo.py estado` llega al Semáforo (código 0, los dos móviles en verde).
4. Desde ya, el Honor y el Xiaomi se usan solo con turno; se acabaron los avisos por mensaje entre sesiones.
